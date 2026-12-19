import {
  signIn,
  signUp,
  signOut,
  getCurrentUser,
  onAuthStateChange
} from "./auth.js";
import {
  getProfile,
  getUserMovies,
  upsertUserMovie,
  removeUserMovie
} from "./db.js";
import {
  getPosterUrl,
  searchMovies,
  getMovieDetails
} from "./tmdbClient.js";
import { getRecommendations } from "./recommendations.js";

const state = {
  view: "home",
  user: null,
  userMovies: [],
  userMovieMap: new Map(),
  recommendations: [],
  carouselIndex: 0,
  authMode: "signin",
  searchTimer: null
};

// DOM references
const viewEls = {
  home: document.getElementById("home-view"),
  films: document.getElementById("films-view"),
  profile: document.getElementById("profile-view"),
  search: document.getElementById("search-view")
};

  const navButtons = Array.from(document.querySelectorAll("[data-view]"));
  const authBtn = document.getElementById("auth-btn");
  const searchInput = document.getElementById("search-input");


// Grabbing necessary components from index.html
// Carousel
  const carouselTrack = document.getElementById("for-you-carousel");
  const carouselPrev = document.getElementById("carousel-prev");
  const carouselNext = document.getElementById("carousel-next");
  const carouselReason = document.getElementById("carousel-reason");

// My Films rows
  const watchedRow = document.getElementById("watched-row");
  const likedRow = document.getElementById("liked-row");
  const toWatchRow = document.getElementById("towatch-row");

// Profile & Search
  const profileCard = document.getElementById("profile-card");
  const searchResultsEl = document.getElementById("search-results");

// Auth Modal
  const authModal = document.getElementById("auth-modal");
  const authForm = document.getElementById("auth-form");
  const authTitle = document.getElementById("auth-title");
  const authEmail = document.getElementById("auth-email");
  const authPassword = document.getElementById("auth-password");
  const authConfirmPass = document.getElementById("auth-confirm-pass-wrap");
  const authConfirmPassInput = document.getElementById("auth-confirm-pass");
  const authUsernameWrap = document.getElementById("auth-username-wrap");
  const authUsername = document.getElementById("auth-username");
  const authError = document.getElementById("auth-error");
  const authSubmit = document.getElementById("auth-submit");
  const authToggleMode = document.getElementById("auth-toggle-mode");
  const authClose = document.getElementById("auth-close");

// Toast
  const toastBar = document.getElementById("toast");

// Movie Modal
  const movieModal = document.getElementById("movie-modal");
  const movieModalContent = document.getElementById("movie-modal-content");

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function setView(viewName) {
  if (!viewEls[viewName]) return;
  state.view = viewName;

  for (const [key, el] of Object.entries(viewEls)) {
    el.hidden = key !== viewName;
  }

  for (const btn of navButtons) {
    btn.classList.toggle("active", btn.dataset.view === viewName);
  }

  if (viewName === "films") {
    renderMyFilms();
  } else if (viewName === "profile") {
    renderProfile();
  }
}

function syncAuthButton() {
  authBtn.textContent = state.user ? "Sign Out" : "Sign In";
}

function rebuildMovieMap(rows) {
  state.userMovies = Array.isArray(rows) ? rows : [];
  state.userMovieMap = new Map(
    state.userMovies.map((row) => [Number(row.tmdb_movie_id), row])
  );
}

async function refreshUserData({ reloadRecommendations = true } = {}) {
  if (!state.user) {
    rebuildMovieMap([]);
  } else {
    try {
      const rows = await getUserMovies();
      rebuildMovieMap(rows);
    } catch (err) {
      console.error("Failed to load user movies:", err);
      rebuildMovieMap([]);
    }
  }

  renderMyFilms();
  if (state.view === "profile") {
    renderProfile();
  }

  if (reloadRecommendations) {
    await loadRecommendations();
  }
}

async function loadRecommendations() {
  carouselTrack.innerHTML = `<p class="empty-note">Loading recommendations...</p>`;
  carouselReason.textContent = "";

  try {
    const recs = await getRecommendations({ limit: 15, seedLimit: 5 });
    state.recommendations = recs;
    state.carouselIndex = 0;
    renderCarousel();
  } catch (err) {
    console.error("Failed to load recommendations:", err);
    carouselTrack.innerHTML = `<p class="empty-note">Could not load recommendations right now. Check that /api/tmdb is running via vercel dev.</p>`;
  }
}

function renderCarousel() {
  const list = state.recommendations;
  if (!list.length) {
    carouselTrack.innerHTML = `<p class="empty-note">No recommendations available yet.</p>`;
    carouselReason.textContent = "";
    return;
  }

  const len = list.length;
  const centerIdx = ((state.carouselIndex % len) + len) % len;
  const prevIdx = (centerIdx - 1 + len) % len;
  const nextIdx = (centerIdx + 1) % len;

  const slots = len >= 3
    ? [
        { movie: list[prevIdx], role: "side", offset: -1 },
        { movie: list[centerIdx], role: "center", offset: 0 },
        { movie: list[nextIdx], role: "side", offset: 1 }
      ]
    : [{ movie: list[centerIdx], role: "center", offset: 0 }];

  carouselTrack.innerHTML = "";

  for (const { movie, role, offset } of slots) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = `carousel-card ${role}`;

    const posterUrl = getPosterUrl(movie.poster_path);
    card.innerHTML = posterUrl
      ? `<img src="${escapeHtml(posterUrl)}" alt="${escapeHtml(movie.title)}" loading="lazy" />`
      : `<div class="poster-fallback">${escapeHtml(movie.title)}</div>`;

    card.addEventListener("click", () => {
      if (offset === 0) {
        openMovieModal(movie.tmdb_movie_id, movie);
      } else {
        state.carouselIndex = (centerIdx + offset + len) % len;
        renderCarousel();
      }
    });

    carouselTrack.appendChild(card);
  }

  const activeMovie = list[centerIdx];
  const reasons = Array.isArray(activeMovie.reasons) ? activeMovie.reasons : [];
  carouselReason.textContent = reasons.length
    ? `${activeMovie.title} — ${reasons.join(" · ")}`
    : activeMovie.title;
}

function createPosterCard(movieLike) {
  const id = Number(movieLike.tmdb_movie_id ?? movieLike.id);
  const title = movieLike.title || "Untitled";
  const posterUrl = getPosterUrl(movieLike.poster_path);

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "poster-card";
  btn.innerHTML = posterUrl
    ? `<img src="${escapeHtml(posterUrl)}" alt="${escapeHtml(title)}" loading="lazy" />`
    : `<div class="poster-fallback">${escapeHtml(title)}</div>`;

  btn.addEventListener("click", () => openMovieModal(id, movieLike));
  return btn;
}

function renderRow(container, rows, emptyMessage) {
  container.innerHTML = "";
  if (!rows.length) {
    container.innerHTML = `<p class="empty-note">${escapeHtml(emptyMessage)}</p>`;
    return;
  }
  for (const row of rows) {
    container.appendChild(createPosterCard(row));
  }
}

function renderMyFilms() {
  if (!state.user) {
    const msg = "Sign in to view your saved films.";
    renderRow(watchedRow, [], msg);
    renderRow(likedRow, [], msg);
    renderRow(toWatchRow, [], msg);
    return;
  }

  const watched = state.userMovies.filter((r) => Boolean(r.is_watched ?? r.status === "watched"));
  const liked = state.userMovies.filter((r) => Boolean(r.is_liked ?? r.status === "liked"));
  const toWatch = state.userMovies.filter((r) => Boolean(r.is_to_watch ?? r.status === "to_watch"));

  renderRow(watchedRow, watched, "No watched movies yet.");
  renderRow(likedRow, liked, "No liked movies yet.");
  renderRow(toWatchRow, toWatch, "Your watchlist is empty.");
}

async function renderProfile() {
  if (!state.user) {
    profileCard.innerHTML = `
      <h2>Profile</h2>
      <p class="empty-note">Sign in to view your profile and movie stats.</p>
      <div class="modal-actions">
        <button type="button" id="profile-signin-btn" class="pill-btn active">Sign In</button>
      </div>
    `;
    document
      .getElementById("profile-signin-btn")
      ?.addEventListener("click", () => openAuthModal("signin"));
    return;
  }

  let profile = null;
  try {
    profile = await getProfile();
  } catch {
    profile = null;
  }

  const counts = {
    total: state.userMovies.length,
    watched: state.userMovies.filter((r) => Boolean(r.is_watched ?? r.status === "watched")).length,
    liked: state.userMovies.filter((r) => Boolean(r.is_liked ?? r.status === "liked")).length,
    to_watch: state.userMovies.filter((r) => Boolean(r.is_to_watch ?? r.status === "to_watch")).length
  };

  const displayName =
    profile?.username ||
    state.user.user_metadata?.username ||
    state.user.email ||
    "Movbox User";

  profileCard.innerHTML = `
    <h2>${escapeHtml(displayName)}</h2>
    <p class="empty-note">${escapeHtml(state.user.email || "")}</p>
    <p><strong>Total Saved:</strong> ${counts.total}</p>
    <p><strong>Watched:</strong> ${counts.watched} · <strong>Liked:</strong> ${counts.liked} · <strong>Want to Watch:</strong> ${counts.to_watch}</p>
    <div class="modal-actions">
      <button type="button" id="profile-films-btn" class="pill-btn active">Open My Films</button>
      <button type="button" id="profile-signout-btn" class="pill-btn">Sign Out</button>
    </div>
  `;

  document
    .getElementById("profile-films-btn")
    ?.addEventListener("click", () => setView("films"));
  document
    .getElementById("profile-signout-btn")
    ?.addEventListener("click", () => signOut());
}

async function runSearch(query) {
  const trimmed = query.trim();
  if (!trimmed) {
    setView("home");
    return;
  }

  setView("search");
  searchResultsEl.innerHTML = `<p class="empty-note">Searching...</p>`;

  try {
    const data = await searchMovies(trimmed, 1);
    const results = Array.isArray(data?.results) ? data.results : [];
    searchResultsEl.innerHTML = "";

    if (!results.length) {
      searchResultsEl.innerHTML = `<p class="empty-note">No movies found for "${escapeHtml(trimmed)}".</p>`;
      return;
    }

    for (const movie of results) {
      searchResultsEl.appendChild(
        createPosterCard({
          tmdb_movie_id: movie.id,
          title: movie.title || movie.original_title,
          poster_path: movie.poster_path
        })
      );
    }
  } catch (err) {
    console.error("Search failed:", err);
    searchResultsEl.innerHTML = `<p class="empty-note">Search failed. Check that /api/tmdb is reachable.</p>`;
  }
}

function openAuthModal(mode = "signin") {
    state.authMode = mode;
    authError.textContent = "";
    const isSignUp = mode === "signup";
    authTitle.textContent = isSignUp ? "Create Account" : "Sign In";
    authSubmit.textContent = isSignUp ? "Sign Up" : "Sign In";
    authUsernameWrap.hidden = !isSignUp;
    authConfirmPass.hidden = !isSignUp;
    authConfirmPassInput.value = "";
    authConfirmPassInput.required = isSignUp;
    authToggleMode.textContent = isSignUp
        ? "Already have an account? Sign In"
        : "Need an account? Sign Up";
    authModal.showModal();
    }

async function openMovieModal(tmdbMovieId, fallback = {}) {
  const id = Number(tmdbMovieId);
  let details = fallback;

  movieModalContent.innerHTML = `<p class="empty-note">Loading movie...</p>`;
  movieModal.showModal();

  try {
    details = await getMovieDetails(id);
  } catch {
    // Keep fallback metadata if details call fails.
  }

  const saved = state.userMovieMap.get(id) || null;
  const initialWatched = Boolean(saved?.is_watched ?? saved?.status === "watched");
  const initialLiked = Boolean(saved?.is_liked ?? saved?.status === "liked");
  const initialToWatch = Boolean(saved?.is_to_watch ?? saved?.status === "to_watch");
  const title = details.title || fallback.title || "Untitled";
  const overview = details.overview || "No overview available.";
  const releaseYear = (details.release_date || "").slice(0, 4);
  const ratingValue = details.vote_average
    ? Number(details.vote_average).toFixed(1)
    : null;
  const posterUrl = getPosterUrl(details.poster_path ?? fallback.poster_path);

  const statuses = [
    { key: "to_watch", label: "Want to Watch" },
    { key: "watched", label: "Watched" },
    { key: "liked", label: "Liked" }
  ];

  const ratings = [
    { key: "disliked", label: "Disliked" },
    { key: "liked", label: "Liked" },
    { key: "really_liked", label: "Really Liked" }
  ];

  movieModalContent.innerHTML = `
    <div style="display:flex;gap:1rem;align-items:flex-start;">
      ${
        posterUrl
          ? `<img src="${escapeHtml(posterUrl)}" alt="${escapeHtml(title)}" style="width:110px;border-radius:6px;flex-shrink:0;" />`
          : ""
      }
      <div>
        <h2 style="margin:0 0 0.35rem;">${escapeHtml(title)}</h2>
        <p class="empty-note" style="margin:0 0 0.6rem;">
          ${releaseYear ? escapeHtml(releaseYear) : ""}${ratingValue ? ` · ★ ${escapeHtml(ratingValue)}` : ""}
        </p>
        <p style="margin:0;font-size:0.92rem;line-height:1.45;">${escapeHtml(overview)}</p>
      </div>
    </div>

    <div>
      <div class="empty-note" style="margin-bottom:0.35rem;">List Status</div>
      <div class="modal-actions">
                ${statuses
          .map((s) => {
            const isActive =
              s.key === "watched"
                ? initialWatched
                : s.key === "liked"
                ? initialLiked
                : initialToWatch;
            return `<button type="button" class="pill-btn ${isActive ? "active" : ""}" data-status="${s.key}">${s.label}</button>`;
          })
          .join("")}
      </div>
    </div>

    <div>
      <div class="empty-note" style="margin-bottom:0.35rem;">Rating</div>
      <div class="modal-actions">
        ${ratings
          .map(
            (r) =>
              `<button type="button" class="pill-btn ${saved?.rating === r.key ? "active" : ""}" data-rating="${r.key}">${r.label}</button>`
          )
          .join("")}
      </div>
    </div>

    <p id="movie-modal-error" class="form-error"></p>

    <div class="modal-actions">
      ${saved ? `<button type="button" id="movie-remove-btn" class="pill-btn">Remove from List</button>` : ""}
      <button type="button" id="movie-close-btn" class="pill-btn">Close</button>
    </div>
  `;

    const modalError = document.getElementById("movie-modal-error");
  const statusButtons = Array.from(movieModalContent.querySelectorAll("[data-status]"));
  const ratingButtons = Array.from(movieModalContent.querySelectorAll("[data-rating]"));
  const removeBtn = document.getElementById("movie-remove-btn");
  let isSaving = false;

    const getFlags = (row) => ({
    isWatched: Boolean(row?.is_watched ?? row?.status === "watched"),
    isLiked: Boolean(row?.is_liked ?? row?.status === "liked"),
    isToWatch: Boolean(row?.is_to_watch ?? row?.status === "to_watch"),
    rating: row?.rating ?? null
  });

  const setActivePills = ({ isWatched, isLiked, isToWatch, rating }) => {
    statusButtons.forEach((btn) => {
      const key = btn.dataset.status;
      const active =
        key === "watched" ? isWatched : key === "liked" ? isLiked : isToWatch;
      btn.classList.toggle("active", Boolean(active));
    });
    ratingButtons.forEach((btn) => {
      btn.classList.toggle("active", Boolean(rating) && btn.dataset.rating === rating);
    });
  };

  const setModalDisabled = (disabled) => {
    [...statusButtons, ...ratingButtons].forEach((btn) => {
      btn.disabled = disabled;
    });
    if (removeBtn) removeBtn.disabled = disabled;
  };

  const syncLocalMovieState = (flags, rowFromDb = null) => {
    const updatedRow = rowFromDb || {
      ...(state.userMovieMap.get(id) || saved || {}),
      user_id: state.user.id,
      tmdb_movie_id: id,
      title,
      poster_path: details.poster_path ?? fallback.poster_path ?? null,
      is_watched: flags.isWatched,
      is_liked: flags.isLiked,
      is_to_watch: flags.isToWatch,
      status: flags.isWatched ? "watched" : flags.isToWatch ? "to_watch" : "liked",
      rating: flags.rating
    };

    state.userMovieMap.set(id, updatedRow);
    const idx = state.userMovies.findIndex((r) => Number(r.tmdb_movie_id) === id);
    if (idx >= 0) {
      state.userMovies[idx] = updatedRow;
    } else {
      state.userMovies.unshift(updatedRow);
    }
  };

  const persist = async (nextFlags) => {
    if (!state.user) {
      movieModal.close();
      openAuthModal("signin");
      return;
    }
    if (isSaving) return;

    const currentSaved = state.userMovieMap.get(id) || saved;
    const prevSaved = currentSaved ? { ...currentSaved } : null;
    const normalized = {
      isWatched: Boolean(nextFlags.isWatched),
      isLiked: Boolean(nextFlags.isLiked),
      isToWatch: nextFlags.isWatched ? false : Boolean(nextFlags.isToWatch),
      rating: nextFlags.rating ?? null
    };

    isSaving = true;
    modalError.textContent = "";
    setModalDisabled(true);
    setActivePills(normalized);

    try {
      const savedRow = await upsertUserMovie({
        tmdbMovieId: id,
        title,
        posterPath: details.poster_path ?? fallback.poster_path ?? null,
        isWatched: normalized.isWatched,
        isLiked: normalized.isLiked,
        isToWatch: normalized.isToWatch,
        rating: normalized.rating
      });

      syncLocalMovieState(normalized, savedRow);
      showToast("Saved to MovBox", 2500)
      renderMyFilms();
      if (state.view === "profile") {
        renderProfile();
      }
    } catch (err) {
      if (prevSaved) {
        state.userMovieMap.set(id, prevSaved);
        setActivePills(getFlags(prevSaved));
      } else {
        state.userMovieMap.delete(id);
        setActivePills({ isWatched: false, isLiked: false, isToWatch: false, rating: null });
      }
      modalError.textContent = err.message || "Could not save movie.";
    } finally {
      isSaving = false;
      setModalDisabled(false);
    }
  };

  statusButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const current = getFlags(state.userMovieMap.get(id) || saved);
      const key = btn.dataset.status;

      if (key === "watched") {
        current.isWatched = !current.isWatched;
        if (current.isWatched) current.isToWatch = false;
      } else if (key === "liked") {
        current.isLiked = !current.isLiked;
      } else if (key === "to_watch") {
        current.isToWatch = !current.isToWatch;
        if (current.isToWatch) current.isWatched = false;
      }

      persist(current);
    });
  });

  ratingButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const current = getFlags(state.userMovieMap.get(id) || saved);
      const clickedRating = btn.dataset.rating;
      current.rating = current.rating === clickedRating ? null : clickedRating;

      // If user rates a movie that has no status flags yet, mark it watched/liked sensibly.
      if (!current.isWatched && !current.isLiked && !current.isToWatch) {
        current.isWatched = true;
        if (clickedRating !== "disliked") current.isLiked = true;
      }

      persist(current);
    });
  });


  document.getElementById("movie-remove-btn")?.addEventListener("click", async () => {
    if (isSaving) return;
    isSaving = true;
    modalError.textContent = "";
    setModalDisabled(true);
    if (removeBtn) {
      removeBtn.classList.add("is-loading");
      removeBtn.textContent = "Removing...";
    }

    try {
      await removeUserMovie(id);
      await refreshUserData({ reloadRecommendations: true });
      movieModal.close();
      showToast("Removed from your list", 2500);
    } catch (err) {
      const message = err.message || "Could not remove movie.";
      modalError.textContent = message;
      showToast(message, 4000);
    } finally {
      isSaving = false;
      setModalDisabled(false);
      if (removeBtn) {
        removeBtn.classList.remove("is-loading");
        removeBtn.textContent = "Remove from List";
      }
    }
  });

  document
    .getElementById("movie-close-btn")
    ?.addEventListener("click", () => movieModal.close());
}

// Event Listeners
for (const btn of navButtons) {
  btn.addEventListener("click", () => setView(btn.dataset.view));
}

authBtn.addEventListener("click", async () => {
  if (state.user) {
    await signOut();
  } else {
    openAuthModal("signin");
  }
});

// Adding a toast thing

let toastTimer = null;
function showToast(message, duration = 10000) {
    if (!toastBar) return;
    toastBar.textContent = message;
    toastBar.hidden = false; 
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
    toastBar.hidden = true; 
    }, duration
    )};

authToggleMode.addEventListener("click", () => {
  openAuthModal(state.authMode === "signin" ? "signup" : "signin");
});

authClose.addEventListener("click", () => authModal.close());

authForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  authError.textContent = "";

  const email = authEmail.value.trim();
  const password = authPassword.value;
  const username = authUsername.value.trim();

  try {
    if (state.authMode === "signup") {
      if (password !== authConfirmPassInput.value) {
        authError.textContent = "Passwords do not match.";
        return;
      }

      const data = await signUp(email, password, username);

      if (data?.user?.identities?.length === 0) {
        showToast("If that email isn't already registered, check your inbox.");
      } else {
        showToast("Account created! Please check your email to use MovBox!");
      }
    } else {
      await signIn(email, password);
    }

    authModal.close();
    authForm.reset();
  } catch (err) {
    authError.textContent = err.message || "Authentication failed.";
  }
});



carouselPrev.addEventListener("click", () => {
  if (!state.recommendations.length) return;
  state.carouselIndex -= 1;
  renderCarousel();
});

carouselNext.addEventListener("click", () => {
  if (!state.recommendations.length) return;
  state.carouselIndex += 1;
  renderCarousel();
});

document.querySelectorAll("[data-scroll-row]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const row = document.getElementById(btn.dataset.scrollRow);
    row?.scrollBy({ left: 420, behavior: "smooth" });
  });
});

searchInput.addEventListener("input", () => {
  clearTimeout(state.searchTimer);
  state.searchTimer = setTimeout(() => {
    runSearch(searchInput.value);
  }, 300);
});

// Boot
async function init() {
  state.user = await getCurrentUser();
  syncAuthButton();
  setView("home");
  await refreshUserData({ reloadRecommendations: true });

  onAuthStateChange(async (user) => {
    state.user = user;
    syncAuthButton();
    await refreshUserData({ reloadRecommendations: true });
  });
}

init();
