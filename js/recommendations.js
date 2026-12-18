import { getUserMovies } from "./db.js";
import { fetchFromProxy } from "./tmdbClient.js";

/**
 * Fetch JSON from the Movbox Vercel proxy (/api/tmdb).
 * Expects api/tmdb.js to accept a `endpoint` query param (e.g. /movie/550/recommendations).
 */

const RATING_WEIGHTS = {
  really_liked: 3,
  liked: 1.5,
  disliked: -3
};

const FLAG_FALLBACK_WEIGHTS = {
  liked: 1,
  watched: 0.25,
  to_watch: 0
};

function getFlags(row) {
  return {
    isWatched: Boolean(row.is_watched ?? row.status === "watched"),
    isLiked: Boolean(row.is_liked ?? row.status === "liked"),
    isToWatch: Boolean(row.is_to_watch ?? row.status === "to_watch")
  };
}

function getSeedWeight(row) {
  if (row.rating && Object.hasOwn(RATING_WEIGHTS, row.rating)) {
    return RATING_WEIGHTS[row.rating];
  }

  const { isLiked, isWatched, isToWatch } = getFlags(row);
  let weight = 0;

  if (isLiked) weight += FLAG_FALLBACK_WEIGHTS.liked;
  if (isWatched) weight += FLAG_FALLBACK_WEIGHTS.watched;
  if (isToWatch && weight === 0) weight += FLAG_FALLBACK_WEIGHTS.to_watch;

  return weight;
}


function normalizeCandidate(movie, fallbackPoster = null) {
  return {
    tmdb_movie_id: Number(movie.id),
    title: movie.title || movie.original_title || "Untitled",
    poster_path: movie.poster_path ?? fallbackPoster,
    overview: movie.overview || "",
    release_date: movie.release_date || "",
    vote_average: Number(movie.vote_average || 0),
    genre_ids: Array.isArray(movie.genre_ids) ? movie.genre_ids : []
  };
}

/**
 * Generates ranked movie recommendations for the currently signed-in user.
 */
export async function getRecommendations({
  limit = 20,
  seedLimit = 5,
  includeFallbackTrending = true
} = {}) {
  const userMovies = await getUserMovies();

  // Exclude anything the user already has in user_movies.
  const excludedIds = new Set(
    userMovies.map((row) => Number(row.tmdb_movie_id))
  );

  const positiveGenreScores = new Map();
  const negativeGenreScores = new Map();
  const candidates = new Map();

  // Build weighted seeds from rated/saved movies.
  const weightedSeeds = userMovies
    .map((row) => ({ row, weight: getSeedWeight(row) }))
    .filter((entry) => entry.weight !== 0)
    .sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight));

  const positiveSeeds = weightedSeeds
    .filter((entry) => entry.weight > 0)
    .slice(0, seedLimit);

  const negativeSeeds = weightedSeeds
    .filter((entry) => entry.weight < 0)
    .slice(0, seedLimit);

  // Pull recommendations + details for positive seeds.
  await Promise.all(
    positiveSeeds.map(async ({ row, weight }) => {
      try {
        const [recsData, detailsData] = await Promise.all([
          fetchFromProxy(`/movie/${row.tmdb_movie_id}/recommendations`, { page: 1 }),
          fetchFromProxy(`/movie/${row.tmdb_movie_id}`).catch(() => null)
        ]);

        const genres = Array.isArray(detailsData?.genres)
          ? detailsData.genres.map((g) => g.id)
          : [];

        for (const genreId of genres) {
          positiveGenreScores.set(
            genreId,
            (positiveGenreScores.get(genreId) || 0) + weight
          );
        }

        const results = Array.isArray(recsData?.results) ? recsData.results : [];
        results.forEach((movie, index) => {
          const id = Number(movie.id);
          if (!id || excludedIds.has(id)) return;

          // Earlier TMDb items are stronger matches; decay gently by rank.
          const rankDecay = 1 / (1 + index * 0.15);
          const delta = weight * 2.5 * rankDecay;

          const existing = candidates.get(id) || {
            movie: normalizeCandidate(movie),
            score: 0,
            reasons: new Set()
          };

          existing.score += delta;
                    const { isLiked } = getFlags(row);
          const titleLabel = row.title || "a saved movie";
          const reason =
            row.rating === "really_liked"
              ? `Because you really liked ${titleLabel}`
              : row.rating === "liked" || isLiked
                ? `Because you liked ${titleLabel}`
                : `Because you watched ${titleLabel}`;
          existing.reasons.add(reason);

          candidates.set(id, existing);
        });
      } catch {
        // Ignore single-seed proxy failures so one bad ID doesn't break the feed.
      }
    })
  );

  // Penalize candidates that show up as similar to disliked movies & record negative genres.
  await Promise.all(
    negativeSeeds.map(async ({ row, weight }) => {
      try {
        const [similarData, detailsData] = await Promise.all([
          fetchFromProxy(`/movie/${row.tmdb_movie_id}/similar`, { page: 1 }),
          fetchFromProxy(`/movie/${row.tmdb_movie_id}`).catch(() => null)
        ]);

        const genres = Array.isArray(detailsData?.genres)
          ? detailsData.genres.map((g) => g.id)
          : [];

        for (const genreId of genres) {
          negativeGenreScores.set(
            genreId,
            (negativeGenreScores.get(genreId) || 0) + Math.abs(weight)
          );
        }

        const results = Array.isArray(similarData?.results)
          ? similarData.results
          : [];
        for (const movie of results) {
          const id = Number(movie.id);
          if (!id || excludedIds.has(id)) continue;

          const existing = candidates.get(id);
          if (existing) {
            existing.score += weight * 1.5; // weight is negative (-3)
          }
        }
      } catch {
        // Ignore single-seed failures.
      }
    })
  );

  // Cold-start / top-up fallback using trending movies when user has few/no seeds.
  if (includeFallbackTrending && candidates.size < limit) {
    try {
      const trendingData = await fetchFromProxy("/trending/movie/week", {
        page: 1
      });
      const trending = Array.isArray(trendingData?.results)
        ? trendingData.results
        : [];

      trending.forEach((movie, index) => {
        const id = Number(movie.id);
        if (!id || excludedIds.has(id)) return;

        const existing = candidates.get(id) || {
          movie: normalizeCandidate(movie),
          score: 0,
          reasons: new Set(["Trending this week"])
        };

        existing.score += Math.max(0.2, 1.5 - index * 0.05);
        candidates.set(id, existing);
      });
    } catch {
      // If fallback fails, return whatever scored candidates were gathered.
    }
  }

  // Apply genre affinity bonus/penalty across all candidates.
  for (const entry of candidates.values()) {
    for (const genreId of entry.movie.genre_ids) {
      const pos = positiveGenreScores.get(genreId) || 0;
      const neg = negativeGenreScores.get(genreId) || 0;
      entry.score += pos * 0.35 - neg * 0.25;
    }
  }

  return Array.from(candidates.values())
    .sort((a, b) => b.score - a.score || b.movie.vote_average - a.movie.vote_average)
    .slice(0, limit)
    .map(({ movie, score, reasons }) => ({
      ...movie,
      score: Number(score.toFixed(2)),
      reasons: Array.from(reasons)
    }));
}
