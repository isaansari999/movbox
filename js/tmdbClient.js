// Make the poster path base link early, TMDb only returns image path but not full image address
const IMAGE_BASE = "https://image.tmdb.org/t/p/w500";

// Building our URL to make the API call via api/tmdb.js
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

// Plug our poster path so we can have our cards
export function getPosterUrl(posterPath) {
  return posterPath ? `${IMAGE_BASE}${posterPath}` : "";
}

// Helper functions to get the right movies 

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
