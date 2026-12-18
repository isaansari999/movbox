const IMAGE_BASE = "https://image.tmdb.org/t/p/w500";

export async function fetchFromProxy(endpoint, params = {}) {
  const url = new URL("/api/tmdb", window.location.origin);
  url.searchParams.set("endpoint", endpoint);

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`TMDb proxy error: ${response.status}`);
  }
  return response.json();
}

export function getPosterUrl(posterPath) {
  return posterPath ? `${IMAGE_BASE}${posterPath}` : "";
}

export function getTrendingMovies(page = 1) {
  return fetchFromProxy("/trending/movie/week", { page });
}

export function discoverMovies(params = {}) {
  return fetchFromProxy("/discover/movie", params);
}

export function searchMovies(query, page = 1) {
  return fetchFromProxy("/search/movie", { query, page });
}

export function getMovieDetails(movieId) {
  return fetchFromProxy(`/movie/${movieId}`, {
    append_to_response: "recommendations,similar,credits"
  });
}
