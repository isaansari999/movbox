import { supabase } from "./config.js";
import { getCurrentUser } from "./auth.js";

const VALID_RATINGS = new Set(["disliked", "liked", "really_liked"]);
const VALID_STATUSES = new Set(["watched", "liked", "to_watch"]);

export async function getProfile() {
  const user = await getCurrentUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (error) throw error;
  return data;
}

export async function getUserMovies() {
  const user = await getCurrentUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("user_movies")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data;
}

export async function upsertUserMovie({
  tmdbMovieId,
  title = null,
  posterPath = null,
  status = null,
  isWatched = false,
  isLiked = false,
  isToWatch = false,
  rating = null
}) {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("You must be signed in to save movies.");
  }

  const normalizedToWatch = isWatched ? false : Boolean(isToWatch);
  const resolvedStatus =
    status ??
    (isWatched ? "watched" : normalizedToWatch ? "to_watch" : isLiked ? "liked" : "watched");

  if (!VALID_STATUSES.has(resolvedStatus)) {
    throw new Error(
      "Invalid status. Expected 'watched', 'liked', or 'to_watch'."
    );
  }

  if (rating !== null && !VALID_RATINGS.has(rating)) {
    throw new Error(
      "Invalid rating. Expected 'disliked', 'liked', 'really_liked', or null."
    );
  }

  const row = {
    user_id: user.id,
    tmdb_movie_id: Number(tmdbMovieId),
    title,
    poster_path: posterPath,
    status: resolvedStatus,
    is_watched: Boolean(isWatched),
    is_liked: Boolean(isLiked),
    is_to_watch: normalizedToWatch,
    rating
  };

  const { data, error } = await supabase
    .from("user_movies")
    .upsert(row, { onConflict: "user_id,tmdb_movie_id" })
    .select()
    .single();

  if (error) throw error;
  return data;
}


export async function removeUserMovie(tmdbMovieId) {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("You must be signed in to remove movies.");
  }

  const { error } = await supabase
    .from("user_movies")
    .delete()
    .eq("user_id", user.id)
    .eq("tmdb_movie_id", Number(tmdbMovieId));

  if (error) throw error;
}
