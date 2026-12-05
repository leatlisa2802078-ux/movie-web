(() => {
  const DEFAULT_DATA = {
    movies: [],
    upcoming: [],
    cinemas: [
      "Relax Cinema Toul Kork",
      "Relax Cinema AEON Mall",
      "Relax Cinema Olympia"
    ],
    formatPrices: { "2D": 0, "3D": 1, "IMAX": 2.5, "4DX": 4 },
    tickets: [
      { name: "Child", basePrice: 3.0, people: 1, icon: "fa-child" },
      { name: "Adult", basePrice: 5.5, people: 1, icon: "fa-user" },
      { name: "Couple", basePrice: 9.5, people: 2, icon: "fa-heart" },
      { name: "Family", basePrice: 15.0, people: 4, icon: "fa-people-roof" }
    ],
    combos: [
      { id: "none", name: "No Combo", price: 0 },
      { id: "solo", name: "Solo Popcorn + Drink", price: 3.5 },
      { id: "couple", name: "Couple Combo", price: 6.5 },
      { id: "yearend", name: "Year End Combo", price: 8.99 }
    ]
  };

  const RAW_DATA = window.RELAX_DATA || {};
  const DATA = {
    movies: Array.isArray(RAW_DATA.movies) ? RAW_DATA.movies : DEFAULT_DATA.movies,
    upcoming: Array.isArray(RAW_DATA.upcoming) ? RAW_DATA.upcoming : DEFAULT_DATA.upcoming,
    cinemas:
      Array.isArray(RAW_DATA.cinemas) && RAW_DATA.cinemas.length
        ? RAW_DATA.cinemas
        : DEFAULT_DATA.cinemas,
    formatPrices: { ...DEFAULT_DATA.formatPrices, ...(RAW_DATA.formatPrices || {}) },
    tickets:
      Array.isArray(RAW_DATA.tickets) && RAW_DATA.tickets.length
        ? RAW_DATA.tickets
        : DEFAULT_DATA.tickets,
    combos:
      Array.isArray(RAW_DATA.combos) && RAW_DATA.combos.length
        ? RAW_DATA.combos
        : DEFAULT_DATA.combos
  };

  const STORAGE_KEYS = {
    FAVORITES: "relax_favorites",
    RECENT: "relax_recent",
    BOOKINGS: "relax_bookings",
    THEME: "relax_theme",
    LANG: "relax_lang",
    FNB_CART: "relax_fnb_cart"
  };

  const FALLBACK_POSTER =
    "data:image/svg+xml;charset=UTF-8," +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="580" viewBox="0 0 400 580">
        <rect width="400" height="580" fill="#2b0909"/>
        <rect x="20" y="20" width="360" height="540" rx="16" fill="none" stroke="#8d3030" stroke-width="3"/>
        <text x="200" y="275" text-anchor="middle" fill="#e50914" font-family="Arial,sans-serif" font-size="28" font-weight="bold">RELAX CINEMA</text>
        <text x="200" y="315" text-anchor="middle" fill="#d1bdbd" font-family="Arial,sans-serif" font-size="16">Movie Poster</text>
      </svg>`
    );

  // ---------- Storage & Utility Helpers ----------
  function readStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota errors
    }
  }

  function setBackgroundScrollLocked(locked) {
    document.documentElement.classList.toggle("no-scroll", Boolean(locked));
    document.body.classList.toggle("no-scroll", Boolean(locked));
  }

  function getBookingsCount() {
    const bookings = readStorage(STORAGE_KEYS.BOOKINGS, []);
    return Array.isArray(bookings) ? bookings.length : 0;
  }

  function syncBellBadge() {
    const bellIcon = document.querySelector(".header-right .fa-bell");
    const bellBtn = bellIcon ? bellIcon.closest("button") : null;
    if (!bellBtn) return;

    bellBtn.classList.add("position-relative");
    let badge = bellBtn.querySelector(".notif-count-badge");
    if (!badge) {
      const dot = bellBtn.querySelector(".rounded-circle");
      if (dot) dot.remove();
      badge = document.createElement("span");
      badge.className =
        "notif-count-badge position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger";
      bellBtn.appendChild(badge);
    }

    const count = getBookingsCount();
    badge.textContent = String(count);
    badge.classList.toggle("d-none", count <= 0);
  }

  function getCurrentLang() {
    return localStorage.getItem(STORAGE_KEYS.LANG) || "english";
  }

  function getAllMovies() {
    return [...DATA.movies, ...DATA.upcoming];
  }

  function getFavorites() {
    const favs = readStorage(STORAGE_KEYS.FAVORITES, []);
    return Array.isArray(favs) ? favs.map(Number).filter(Boolean) : [];
  }

  function isFavorite(id) {
    return getFavorites().includes(Number(id));
  }

  function toggleFavorite(id) {
    const numId = Number(id);
    const favs = getFavorites();
    const exists = favs.includes(numId);
    const next = exists ? favs.filter(x => x !== numId) : [...favs, numId];
    writeStorage(STORAGE_KEYS.FAVORITES, next);
    const isKm = getCurrentLang() === "khmer";
    showToast(
      exists
        ? isKm ? "បានដកចេញពីរឿងពេញចិត្ត" : "Removed from Favorites"
        : isKm ? "បានបន្ថែមទៅរឿងពេញចិត្ត" : "Added to Favorites"
    );
    return !exists;
  }

  function recordRecentlyViewed(id) {
    const numId = Number(id);
    if (!numId) return;
    const recent = readStorage(STORAGE_KEYS.RECENT, [])
      .map(Number)
      .filter(x => x && x !== numId);
    recent.unshift(numId);
    writeStorage(STORAGE_KEYS.RECENT, recent.slice(0, 8));
  }

  function getLocalDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function getFormatClass(format) {
    const f = String(format || "2D").toLowerCase();
    if (f === "3d") return "format-3d";
    if (f === "imax") return "format-imax";
    if (f === "4dx") return "format-4dx";
    return "format-2d";
  }

  function showToast(message) {
    const existing = document.querySelector(".relax-toast");
    if (existing) existing.remove();
    const toast = document.createElement("div");
    toast.className = "relax-toast";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 2400);
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function setTextById(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  }

  // ---------- Card Templates ----------
  function createListCard(movie, dateLabel) {
    const fav = isFavorite(movie.id);
    const displayDate = dateLabel || movie.releaseDate || "Today";
    const genres = Array.isArray(movie.genres) ? movie.genres.join(", ") : "";
    return `
      <div class="col-6 col-md-4 col-lg-3">
        <article class="card_box h-100">
          <div class="card_image">
            <a href="./moive_detail_trailer.html?id=${encodeURIComponent(movie.id)}" class="movie-card-link">
              <div class="box_image">
                <img src="${escapeHtml(movie.poster)}" alt="${escapeHtml(movie.title)}" loading="lazy" onerror="this.onerror=null;this.src='${FALLBACK_POSTER}'">
              </div>
            </a>
            <div class="box_iconImage">
              <span class="box_screen ${getFormatClass(movie.format)}">${escapeHtml(movie.format || "2D")}</span>
              <span class="box_heart ${fav ? "is-fav" : ""}">
                <button type="button" class="fav-toggle-btn" data-movie-id="${movie.id}" aria-label="Toggle favorite">
                  <i class="${fav ? "fa-solid" : "fa-regular"} fa-heart"></i>
                </button>
              </span>
            </div>
          </div>
          <a href="./moive_detail_trailer.html?id=${encodeURIComponent(movie.id)}" class="movie-card-link">
            <div class="box_text">
              <div class="box_detail">
                <div class="text_date">${escapeHtml(displayDate)}</div>
                <div class="text_duration">${escapeHtml(movie.duration || "")}</div>
              </div>
              <div class="text_yearMovies">${escapeHtml(movie.year || "")} • ${escapeHtml(genres)}</div>
              <div class="text_titleMovie">${escapeHtml(movie.title)}</div>
              <div class="hero_rating mt-1"><i class="fa-solid fa-star"></i> ${escapeHtml(movie.rating ?? "N/A")}/10</div>
            </div>
          </a>
        </article>
      </div>
    `;
  }

  function createHomeCard(movie, showRating = false) {
    const fav = isFavorite(movie.id);
    const genres = Array.isArray(movie.genres) ? movie.genres.join(", ") : "";
    const yearGenreText = [movie.year, genres].filter(Boolean).join(" • ");
    const dateText = movie.releaseDate || "Today";
    const durationText = movie.duration || "";

    return `
      <div class="col-6 col-md-4 col-lg-3">
        <article class="card_box hero_box h-100">
          <div class="card_image hero_image position-relative">
            <a href="./moive_detail_trailer.html?id=${encodeURIComponent(movie.id)}" class="movie-card-link">
              <div class="box_image">
                <img src="${escapeHtml(movie.poster)}" alt="${escapeHtml(movie.title)}" loading="lazy" onerror="this.onerror=null;this.src='${FALLBACK_POSTER}'">
              </div>
            </a>
            <span class="poster-format-badge ${getFormatClass(movie.format)}">${escapeHtml(movie.format || "2D")}</span>
            <button type="button"
              class="fav-toggle-btn poster-heart-btn ${fav ? "is-wishlisted" : ""}"
              data-movie-id="${movie.id}"
              aria-label="Toggle favorite">
              <i class="${fav ? "fa-solid fa-heart" : "fa-regular fa-heart"}"></i>
            </button>
          </div>
          <a href="./moive_detail_trailer.html?id=${encodeURIComponent(movie.id)}" class="movie-card-link d-block">
            <div class="box_text">
              <div class="box_detail card-hover-meta">
                <span class="text_date">${escapeHtml(dateText)}</span>
                ${durationText ? `<span class="box_duration duration-pill">${escapeHtml(durationText)}</span>` : ""}
              </div>
              <div class="text_yearMovies hero_type">${escapeHtml(yearGenreText)}</div>
              <h4 class="text_titleMovie hero_titleMovie mb-0">${escapeHtml(movie.title)}</h4>
              <div class="hero_rating card-hover-rating">
                <i class="fa-solid fa-star"></i> ${escapeHtml(movie.rating ?? "N/A")}/10
              </div>
            </div>
          </a>
        </article>
      </div>
    `;
  }

  function bindFavoriteButtons(root = document, onToggle = null) {
    root.querySelectorAll(".fav-toggle-btn").forEach(btn => {
      if (btn.dataset.bound) return;
      btn.dataset.bound = "1";
      btn.addEventListener("click", e => {
        e.preventDefault();
        e.stopPropagation();
        const movieId = Number(btn.dataset.movieId);
        const nowFav = toggleFavorite(movieId);

        document.querySelectorAll(`.fav-toggle-btn[data-movie-id="${movieId}"]`).forEach(targetBtn => {
          const icon = targetBtn.querySelector("i");
          const wrapper = targetBtn.closest(".box_heart");
          if (icon) {
            icon.classList.toggle("fa-solid", nowFav);
            icon.classList.toggle("fa-regular", !nowFav);
          }
          if (wrapper) {
            wrapper.classList.toggle("is-fav", nowFav);
          } else if (targetBtn.classList.contains("poster-heart-btn") || targetBtn.classList.contains("card-heart-btn")) {
            targetBtn.classList.toggle("is-wishlisted", nowFav);
          } else {
            targetBtn.classList.toggle("btn-danger", nowFav);
            targetBtn.classList.toggle("btn-dark", !nowFav);
          }
        });

        if (typeof onToggle === "function") onToggle(movieId, nowFav);
      });
    });
  }

  // ---------- Global UI (Header, Theme, Lang, Modals, Search) ----------
  function ensureInfoModal() {
    if (document.getElementById("relaxInfoModal")) return;
    const modalHtml = `
      <div class="modal fade" id="relaxInfoModal" tabindex="-1" aria-hidden="true">
        <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
          <div class="modal-content bg-dark text-light border-danger">
            <div class="modal-header border-secondary">
              <h5 class="modal-title fw-bold" id="relaxInfoModalTitle">Information</h5>
              <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <div class="modal-body" id="relaxInfoModalBody"></div>
            <div class="modal-footer border-secondary">
              <button type="button" class="btn btn-danger" data-bs-dismiss="modal">Close</button>
            </div>
          </div>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML("beforeend", modalHtml);
  }

  function openInfoModal(title, htmlBody) {
    ensureInfoModal();
    setTextById("relaxInfoModalTitle", title);
    const bodyEl = document.getElementById("relaxInfoModalBody");
    if (bodyEl) bodyEl.innerHTML = htmlBody;
    const modalEl = document.getElementById("relaxInfoModal");
    if (modalEl && window.bootstrap && window.bootstrap.Modal) {
      setBackgroundScrollLocked(true);
      window.bootstrap.Modal.getOrCreateInstance(modalEl).show();
    }
  }

  function applyLanguage(lang) {
    const isKm = lang === "khmer";
    const navMap = {
      "index.html": isKm ? "ទំព័រដើម" : "Home",
      "list_moives.html": isKm ? "ភាពយន្ត" : "Movie",
      "location.html": isKm ? "រោងកុន" : "Cinema",
      "F&B.html": isKm ? "អាហារ & ភេសជ្ជៈ" : "F&B",
      "moive_coming.html": isKm ? "ឆាប់ៗនេះ" : "UpComing"
    };
    document.querySelectorAll(".nav-row .nav-link, .footer_center .nav-link").forEach(link => {
      const href = link.getAttribute("href") || "";
      const key = Object.keys(navMap).find(k => href.includes(k));
      if (!key) return;
      const icon = link.querySelector("i");
      const iconHtml = icon ? icon.outerHTML + " " : "";
      link.innerHTML = iconHtml + navMap[key];
    });

    const welcome = document.querySelector(".title_Welcome");
    if (welcome) {
      welcome.textContent = isKm ? "សូមស្វាគមន៍មកកាន់ RELAX CINEMA" : "Welcome to RELAX CINEMA";
    }

    const searchInput = document.querySelector(".main-header .search");
    if (searchInput) {
      searchInput.placeholder = isKm
        ? "ស្វែងរកឈ្មោះភាពយន្ត ឬប្រភេទរឿង..."
        : "Search by name movie, category...";
    }
  }

  function applyTheme(theme) {
    const isLight = theme === "light";
    document.body.classList.toggle("light-theme", isLight);
    document.documentElement.setAttribute("data-bs-theme", isLight ? "light" : "dark");
    localStorage.setItem(STORAGE_KEYS.THEME, isLight ? "light" : "dark");

    document
      .querySelectorAll(".header-right .fa-moon, .header-right .fa-sun, #themeToggleBtn i")
      .forEach(icon => {
        icon.classList.toggle("fa-moon", !isLight);
        icon.classList.toggle("fa-sun", isLight);
      });
  }

  function initGlobalUI() {
    const currentFile = window.location.pathname.split("/").pop() || "index.html";
    document.querySelectorAll(".nav-row .nav-link").forEach(link => {
      const href = (link.getAttribute("href") || "").replace("./", "");
      if (href === currentFile) {
        link.classList.add("active");
      }
    });

    document.addEventListener("shown.bs.modal", () => setBackgroundScrollLocked(true));
    document.addEventListener("hidden.bs.modal", () => {
      if (!document.querySelector(".modal.show")) {
        setBackgroundScrollLocked(false);
      }
    });
    window.addEventListener("storage", syncBellBadge);

    // Theme toggle (Universal Event Delegation - works on every page)
    const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME) || "dark";
    applyTheme(savedTheme);

    document.addEventListener("click", e => {
      const headerControl = e.target.closest(".header-right button, .header-right a, #themeToggleBtn");
      if (!headerControl) return;
      const hasThemeIcon =
        headerControl.id === "themeToggleBtn" ||
        headerControl.querySelector(".fa-moon, .fa-sun, [data-icon='moon'], [data-icon='sun']");
      if (!hasThemeIcon) return;

      e.preventDefault();
      const nextTheme = document.body.classList.contains("light-theme") ? "dark" : "light";
      applyTheme(nextTheme);
    });

    // Language selector
    const langSelect = document.querySelector(".header-right #language");
    if (langSelect) {
      const savedLang = getCurrentLang();
      langSelect.value = savedLang;
      applyLanguage(savedLang);
      langSelect.addEventListener("change", e => {
        localStorage.setItem(STORAGE_KEYS.LANG, e.target.value);
        applyLanguage(e.target.value);
      });
    }

    // Bell badge + notifications + recent bookings
    syncBellBadge();
    const bellIcon = document.querySelector(".header-right .fa-bell");
    const bellBtn = bellIcon ? bellIcon.closest("button") : null;
    if (bellBtn) {
      bellBtn.addEventListener("click", () => {
        syncBellBadge();
        const bookings = readStorage(STORAGE_KEYS.BOOKINGS, []);
        const bookingHtml = bookings.length
          ? `<h6 class="fw-bold text-warning mt-3">Your Ticket Bookings (${bookings.length})</h6>
             <ul class="list-group list-group-flush mb-2">
               ${bookings
            .slice(0, 5)
            .map(
              b => `<li class="list-group-item bg-transparent text-light border-secondary px-0">
                     <strong>${escapeHtml(b.movieTitle)}</strong> (${escapeHtml(b.format)}) — <span class="text-warning">${escapeHtml(b.bookingCode || "")}</span><br>
                     <small class="text-secondary">${escapeHtml(b.cinema)} • ${escapeHtml(b.date)} ${escapeHtml(b.showtime)} • Seats: ${escapeHtml((b.seats || []).join(", "))} • <strong>$${Number(b.total || 0).toFixed(2)}</strong></small>
                   </li>`
            )
            .join("")}
             </ul>`
          : `<p class="text-secondary mb-0 mt-3">No ticket bookings saved yet. Open any movie to book seats!</p>`;

        openInfoModal(
          "Promotions & My Bookings",
          `
            <div class="alert alert-danger py-2">
              <strong>Every Wednesday:</strong> Buy 1 Get 1 Free Ticket!
            </div>
            <div class="alert alert-warning py-2">
              <strong>Year End Combo:</strong> Only $8.99 (Save $2.00) at F&amp;B!
            </div>
            ${bookingHtml}
          `
        );
      });
    }

    // Header search redirect for non-movie-list pages
    const headerSearch = document.querySelector(".main-header .search");
    const headerSearchBtn = document.querySelector(".main-header .search-icon");
    const isFilterableMoviePage =
      document.getElementById("movieListContainer") ||
      document.getElementById("upcomingListContainer") ||
      document.getElementById("favMovieContainer");

    if (headerSearch && !isFilterableMoviePage) {
      const goSearch = () => {
        const q = headerSearch.value.trim();
        window.location.href = q
          ? `./list_moives.html?q=${encodeURIComponent(q)}`
          : "./list_moives.html";
      };
      headerSearch.addEventListener("keydown", e => {
        if (e.key === "Enter") {
          e.preventDefault();
          goSearch();
        }
      });
      if (headerSearchBtn) {
        headerSearchBtn.addEventListener("click", e => {
          e.preventDefault();
          goSearch();
        });
      }
    }

    // Footer legal/info links
    const legalContent = {
      License: "<p>Relax Cinema Cambodia Web Platform &copy; 2026. Developed for educational and cinema showcase purposes.</p>",
      "Terms of Service": "<p>Tickets booked online are valid for the selected cinema branch, date, and showtime. Please arrive at least 15 minutes before showtime.</p>",
      "Privacy & Policy": "<p>Your favorite movies, recently viewed history, and booking receipts are stored locally in your browser's localStorage and are never shared externally.</p>",
      Promotions: "<ul><li><strong>Every Wednesday:</strong> Buy 1 Get 1 Free on standard 2D/3D tickets.</li><li><strong>Year End Combo:</strong> Large Popcorn + 2 Soft Drinks + Crunchy Tenders + Midas Sandwich for $8.99.</li></ul>"
    };
    document.querySelectorAll(".privacy .nav-link").forEach(link => {
      link.addEventListener("click", e => {
        e.preventDefault();
        const key = link.textContent.trim();
        openInfoModal(key, legalContent[key] || "<p>Information available at Relax Cinema Cambodia counters.</p>");
      });
    });

    // Smooth scroll to top
    const scrollTopBtn = document.getElementById("scrollTop");
    if (scrollTopBtn) {
      scrollTopBtn.addEventListener("click", e => {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }
  }

  // ---------- Page: index.html ----------
  function initHomePage() {
    const trendingEl = document.getElementById("trendingMoviesContainer");
    const nowShowingEl = document.getElementById("nowShowingContainer");
    if (!trendingEl || !nowShowingEl) return;

    const trendingMovies = DATA.movies.filter(m => m.trending).slice(0, 4);
    trendingEl.innerHTML = (trendingMovies.length ? trendingMovies : DATA.movies.slice(0, 4))
      .map(m => createHomeCard(m, true))
      .join("");
    bindFavoriteButtons(trendingEl);

    let activeGenre = "All";
    const filterBtns = document.querySelectorAll("#homeGenreFilter .btn_filter");

    function renderNowShowing() {
      const list =
        activeGenre === "All"
          ? DATA.movies.slice(0, 8)
          : DATA.movies.filter(m => Array.isArray(m.genres) && m.genres.includes(activeGenre));
      nowShowingEl.innerHTML = list.length
        ? list.map(m => createHomeCard(m, false)).join("")
        : `<div class="col-12 text-center py-4 text-secondary">No movies found in ${escapeHtml(activeGenre)}.</div>`;
      bindFavoriteButtons(nowShowingEl);
    }

    filterBtns.forEach(btn => {
      btn.addEventListener("click", () => {
        filterBtns.forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        activeGenre = btn.dataset.genre || "All";
        renderNowShowing();
      });
    });

    document.querySelectorAll(".feel_card[data-genre]").forEach(card => {
      card.addEventListener("click", () => {
        const genre = card.dataset.genre;
        activeGenre = genre;
        filterBtns.forEach(b => {
          b.classList.toggle("active", b.dataset.genre === genre);
        });
        renderNowShowing();
        const target = document.getElementById("nowShowingSection");
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });

    renderNowShowing();

    // Recently Viewed
    const recentEl = document.getElementById("recentlyViewedContainer");
    if (recentEl) {
      const recentIds = readStorage(STORAGE_KEYS.RECENT, []).map(Number);
      const all = getAllMovies();
      const recentMovies = recentIds
        .map(id => all.find(m => Number(m.id) === id))
        .filter(Boolean)
        .slice(0, 4);

      if (recentMovies.length > 0) {
        recentEl.innerHTML = recentMovies.map(m => createListCard(m)).join("");
        bindFavoriteButtons(recentEl);
      }
    }
  }

  // ---------- Page: list_moives.html / moive_coming.html / fav_movie.html ----------
  function initDateStrip(onDateChange) {
    const dateList = document.getElementById("dateList");
    if (!dateList) return;

    let selectedIndex = 0;
    const today = new Date();
    dateList.innerHTML = "";

    for (let i = 0; i < 14; i++) {
      const date = new Date(today);
      date.setDate(today.getDate() + i);
      const dayName = i === 0 ? "Today" : date.toLocaleDateString("en-US", { weekday: "short" });
      const dayNumber = date.getDate();
      const month = date.toLocaleDateString("en-US", { month: "short" });
      const formattedLabel = `${String(dayNumber).padStart(2, "0")} ${month} ${date.getFullYear()}`;
      const isoDate = getLocalDate(date);

      const box = document.createElement("div");
      box.className = `date_box${i === selectedIndex ? " active" : ""}`;
      box.dataset.date = isoDate;
      box.innerHTML = `
        <div class="date_text">${escapeHtml(dayName)}</div>
        <div class="date_num">${escapeHtml(dayNumber)}</div>
        <div class="date_text">${escapeHtml(month)}</div>
      `;

      box.addEventListener("click", () => {
        selectedIndex = i;
        dateList.querySelectorAll(".date_box").forEach(el => el.classList.remove("active"));
        box.classList.add("active");
        if (typeof onDateChange === "function") {
          onDateChange(isoDate, formattedLabel, i);
        }
      });

      dateList.appendChild(box);
    }

    const firstLabel = `${String(today.getDate()).padStart(2, "0")} ${today.toLocaleDateString("en-US", { month: "short" })} ${today.getFullYear()}`;
    if (typeof onDateChange === "function") {
      onDateChange(getLocalDate(today), firstLabel, 0);
    }
  }

  function initMovieListingPages() {
    const listContainer = document.getElementById("movieListContainer");
    const upcomingContainer = document.getElementById("upcomingListContainer");
    const favContainer = document.getElementById("favMovieContainer");
    if (!listContainer && !upcomingContainer && !favContainer) return;

    const genreSelect = document.getElementById("genreFilter");
    const formatSelect = document.getElementById("formatFilter");
    const headerSearch = document.querySelector(".main-header .search");
    const countLabel = document.getElementById("count_moive");

    const params = new URLSearchParams(window.location.search);
    if (headerSearch && params.get("q")) {
      headerSearch.value = params.get("q");
    }

    let selectedIsoDate = getLocalDate(new Date());
    let selectedDateLabel = "";
    let selectedDayIndex = 0;

    initDateStrip((isoDate, label, dayIdx = 0) => {
      selectedIsoDate = isoDate;
      selectedDateLabel = label;
      selectedDayIndex = Number(dayIdx) || 0;
      render();
    });

    function getSourceList() {
      if (listContainer) return DATA.movies;
      if (upcomingContainer) return DATA.upcoming;
      const favIds = getFavorites();
      return getAllMovies().filter(m => favIds.includes(Number(m.id)));
    }

    function render() {
      const container = listContainer || upcomingContainer || favContainer;
      const emptyEl =
        document.getElementById("moviesEmptyState") ||
        document.getElementById("upcomingEmptyState") ||
        document.getElementById("favEmptyState");

      const genre = genreSelect ? genreSelect.value : "All";
      const format = formatSelect ? formatSelect.value : "All";
      const query = headerSearch ? headerSearch.value.trim().toLowerCase() : "";

      let sourceList = getSourceList();
      if (listContainer && sourceList.length > 1) {
        const shift = selectedDayIndex % sourceList.length;
        const rotated = [...sourceList.slice(shift), ...sourceList.slice(0, shift)];
        const dailyCount = Math.max(4, sourceList.length - (selectedDayIndex % 5));
        sourceList = rotated.slice(0, dailyCount);
      }

      const filtered = sourceList.filter(movie => {
        const genres = Array.isArray(movie.genres) ? movie.genres : [];
        const matchGenre = genre === "All" || genres.includes(genre);
        const matchFormat =
          format === "All" || String(movie.format || "2D").toUpperCase() === format.toUpperCase();
        const matchQuery =
          !query ||
          String(movie.title || "").toLowerCase().includes(query) ||
          genres.join(" ").toLowerCase().includes(query) ||
          String(movie.country || "").toLowerCase().includes(query);
        return matchGenre && matchFormat && matchQuery;
      });

      if (countLabel) {
        countLabel.textContent = `${filtered.length} ${filtered.length === 1 ? "movie" : "movies"}`;
      }

      if (filtered.length === 0) {
        container.innerHTML = "";
        if (emptyEl) emptyEl.classList.remove("d-none");
        return;
      }

      if (emptyEl) emptyEl.classList.add("d-none");
      container.innerHTML = filtered
        .map(m => {
          const cardHtml = createListCard(m, listContainer ? selectedDateLabel : "");
          if (!listContainer || !selectedIsoDate) return cardHtml;
          return cardHtml.replaceAll(
            `href="./moive_detail_trailer.html?id=${encodeURIComponent(m.id)}"`,
            `href="./moive_detail_trailer.html?id=${encodeURIComponent(m.id)}&date=${encodeURIComponent(selectedIsoDate)}"`
          );
        })
        .join("");

      bindFavoriteButtons(container, () => {
        if (favContainer) render();
      });
    }

    if (genreSelect) genreSelect.addEventListener("change", render);
    if (formatSelect) formatSelect.addEventListener("change", render);
    if (headerSearch) {
      headerSearch.addEventListener("input", render);
      const searchBtn = document.querySelector(".main-header .search-icon");
      if (searchBtn) {
        searchBtn.addEventListener("click", e => {
          e.preventDefault();
          render();
        });
      }
    }

    render();
  }

  // ---------- Page: ticket.html ----------
  function initTicketPage() {
    const ticketPricesEl = document.getElementById("ticketPrices");
    const dateInput = document.getElementById("ticketDate");
    const pricePeriodEl = document.getElementById("pricePeriod");
    if (!ticketPricesEl) return;

    let activeFormat = "2D";
    let activeDayType = "weekday";

    const publicHolidays = ["2026-12-25", "2027-01-01"];

    function getPeriodFromDate(dateStr) {
      const d = new Date(dateStr + "T12:00:00");
      if (isNaN(d.getTime())) {
        return { label: "Weekday Price (Mon - Thu)", extra: 0, dayType: "weekday" };
      }
      if (publicHolidays.includes(dateStr)) {
        return { label: "Public Holiday Price (+$1.50/person)", extra: 1.5, dayType: "weekend" };
      }
      const day = d.getDay();
      if (day === 0 || day === 5 || day === 6) {
        return { label: "Weekend Price (+$1.00/person)", extra: 1.0, dayType: "weekend" };
      }
      return { label: "Weekday Price (Mon - Thu)", extra: 0, dayType: "weekday" };
    }

    function renderTickets(customPeriod) {
      const period =
        customPeriod ||
        (activeDayType === "weekend"
          ? { label: "Weekend & Holiday Price (+$1.00/person)", extra: 1.0 }
          : { label: "Weekday Price (Mon - Thu)", extra: 0 });

      if (pricePeriodEl) pricePeriodEl.textContent = period.label;

      const formatExtra = Number(DATA.formatPrices[activeFormat] || 0);

      ticketPricesEl.innerHTML = DATA.tickets
        .map(t => {
          const people = Math.max(1, Number(t.people || 1));
          const price = Number(t.basePrice || 0) + (formatExtra + period.extra) * people;
          return `
            <div class="col-6 col-md-6 col-lg-3">
              <div class="ticket-price-card">
                <i class="fa-solid ${escapeHtml(t.icon || "fa-ticket")}"></i>
                <h4>${escapeHtml(t.name)}</h4>
                <div class="ticket-price">$${price.toFixed(2)}</div>
                <div class="ticket-note">${people} ${people === 1 ? "Person" : "Persons"} • ${escapeHtml(activeFormat)}</div>
              </div>
            </div>
          `;
        })
        .join("");
    }

    document.querySelectorAll("#ticketFormatBtns .format_btn").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#ticketFormatBtns .format_btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        activeFormat = btn.dataset.format || "2D";
        renderTickets();
      });
    });

    document.querySelectorAll("#ticketDayBtns .format_btn").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#ticketDayBtns .format_btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        activeDayType = btn.dataset.day || "weekday";
        renderTickets();
      });
    });

    if (dateInput) {
      dateInput.value = getLocalDate(new Date());
      dateInput.addEventListener("change", () => {
        const info = getPeriodFromDate(dateInput.value);
        activeDayType = info.dayType;
        document.querySelectorAll("#ticketDayBtns .format_btn").forEach(b => {
          b.classList.toggle("active", b.dataset.day === activeDayType);
        });
        renderTickets(info);
      });
      const initial = getPeriodFromDate(dateInput.value);
      activeDayType = initial.dayType;
      document.querySelectorAll("#ticketDayBtns .format_btn").forEach(b => {
        b.classList.toggle("active", b.dataset.day === activeDayType);
      });
      renderTickets(initial);
    } else {
      renderTickets();
    }
  }

  // ---------- Page: location.html ----------
  function initLocationPage() {
    const searchInput = document.getElementById("cinemaSearchInput");
    const cards = document.querySelectorAll(".cinema-card-col");
    const emptyEl = document.getElementById("cinemaEmptyState");
    if (!searchInput || cards.length === 0) return;

    function filterCinemas() {
      const q = searchInput.value.trim().toLowerCase();
      let visible = 0;
      cards.forEach(col => {
        const name = (col.dataset.name || col.textContent || "").toLowerCase();
        const match = !q || name.includes(q);
        col.classList.toggle("d-none", !match);
        if (match) visible++;
      });
      if (emptyEl) emptyEl.classList.toggle("d-none", visible > 0);
    }

    searchInput.addEventListener("input", filterCinemas);
    const btn = document.getElementById("cinemaSearchBtn");
    if (btn) {
      btn.addEventListener("click", e => {
        e.preventDefault();
        filterCinemas();
      });
    }
  }

  // ---------- Page: F&B.html ----------
  function ensureFnbBarActions(orderBar) {
    if (!orderBar || orderBar.querySelector("#fnbBookLink")) return;
    const bookLink = document.createElement("a");
    bookLink.id = "fnbBookLink";
    bookLink.href = "./moive_detail_trailer.html?id=1#bookingSection";
    bookLink.className = "btn btn-sm btn-danger fw-bold ms-1";
    bookLink.textContent = "Book Movie + Snacks";

    const clearBtn = orderBar.querySelector("#fnbClearBtn");
    if (clearBtn && clearBtn.parentElement) {
      clearBtn.parentElement.appendChild(bookLink);
    } else {
      orderBar.appendChild(bookLink);
    }
  }

  function initFnBPage() {
    const orderBar = document.getElementById("fnbOrderBar");
    const foodCards = document.querySelectorAll(".food_card");
    if (!orderBar || foodCards.length === 0) return;

    ensureFnbBarActions(orderBar);
    let cart = readStorage(STORAGE_KEYS.FNB_CART, []);

    function renderCart() {
      if (!Array.isArray(cart) || cart.length === 0) {
        orderBar.classList.add("d-none");
        return;
      }
      orderBar.classList.remove("d-none");
      const total = cart.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.qty || 1), 0);
      const count = cart.reduce((sum, item) => sum + Number(item.qty || 1), 0);
      setTextById(
        "fnbCartSummary",
        `${count} ${count === 1 ? "item" : "items"} (${cart.map(i => `${i.title} ×${i.qty}`).join(", ")})`
      );
      setTextById("fnbCartTotal", `$${total.toFixed(2)}`);
    }

    foodCards.forEach(card => {
      if (card.dataset.fnbBound) return;
      card.dataset.fnbBound = "1";
      const titleEl = card.querySelector(".food_title");
      const priceEl = card.querySelector(".foot_price");
      const textWrap = card.querySelector(".food_text");
      if (!titleEl || !priceEl || !textWrap) return;

      const title = titleEl.textContent.trim();
      const priceMatch = priceEl.textContent.match(/\$([\d.]+)/);
      const price = priceMatch ? parseFloat(priceMatch[1]) : 0;

      const addBtn = document.createElement("button");
      addBtn.type = "button";
      addBtn.className = "btn btn-sm btn-outline-danger mt-2 w-100 fw-bold";
      addBtn.innerHTML = `<i class="fa-solid fa-plus me-1"></i>Add to Order`;
      addBtn.addEventListener("click", () => {
        const existing = cart.find(i => i.title === title);
        if (existing) existing.qty += 1;
        else cart.push({ title, price, qty: 1 });
        writeStorage(STORAGE_KEYS.FNB_CART, cart);
        renderCart();
        showToast(`Added ${title} ($${price.toFixed(2)})`);
      });
      textWrap.appendChild(addBtn);
    });

    const clearBtn = document.getElementById("fnbClearBtn");
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        cart = [];
        writeStorage(STORAGE_KEYS.FNB_CART, []);
        renderCart();
        showToast("Cleared F&B selection");
      });
    }

    renderCart();
  }

  // ---------- Page: contact.html ----------
  function initContactPage() {
    const form = document.getElementById("contactForm");
    const msg = document.getElementById("contactSuccessMsg");
    if (!form) return;

    form.addEventListener("submit", e => {
      e.preventDefault();
      if (msg) msg.classList.remove("d-none");
      showToast("Message sent! We will reply soon.");
      form.reset();
    });
  }

  // ---------- Page: moive_detail_trailer.html / movie-detail.html ----------
  function initMovieDetailPage() {
    const detailRoot = document.getElementById("movieDetailRoot");
    if (!detailRoot) return;

    const params = new URLSearchParams(window.location.search);
    const idParam = Number(params.get("id")) || (DATA.movies[0] && DATA.movies[0].id) || 1;
    const allMovies = getAllMovies();
    const movie = allMovies.find(m => Number(m.id) === idParam) || DATA.movies[0];
    if (!movie) return;

    const isUpcoming =
      Number(movie.id) >= 100 || DATA.upcoming.some(u => Number(u.id) === Number(movie.id));
    recordRecentlyViewed(movie.id);

    document.title = `${movie.title} - Relax Cinema`;
    setTextById("detailBreadcrumbTitle", movie.title);

    const fav = isFavorite(movie.id);
    const lang = getCurrentLang();
    const plotText = lang === "khmer" && movie.overviewKm ? movie.overviewKm : movie.overview || "";
    const genresText = Array.isArray(movie.genres) ? movie.genres.join(" • ") : "";
    const backdropUrl = movie.backdrop || movie.poster || "./image/place_cinema.jpg";
    const scoreValue = movie.rating ?? "8.5";
    const ratingsCount = movie.ratingsCount || "1.2M ratings";
    const directorName = movie.director || "Christopher Nolan";
    const languageName = movie.language || "English";

    detailRoot.classList.remove("detail-hero");
    detailRoot.innerHTML = `
      <div class="dark-detail-card">
        <div class="dark-detail-bg" style="background-image: url('${escapeHtml(backdropUrl)}');"></div>
        <div class="dark-detail-overlay"></div>

        <div class="dark-detail-inner">
          <div class="row g-4 align-items-center">
            <div class="col-12 col-md-4 col-lg-3 text-center">
              <img src="${escapeHtml(movie.poster)}" alt="${escapeHtml(movie.title)}" class="detail-poster-img" onerror="this.onerror=null;this.src='${FALLBACK_POSTER}'">
            </div>

            <div class="col-12 col-md-8 col-lg-9">
              <div class="detail-badges mb-3">
                <span class="badge-pill badge-rating">
                  <i class="fa-solid fa-star text-warning"></i> <strong>${escapeHtml(scoreValue)}</strong><span class="opacity-75">/10</span>
                </span>
                <span class="badge-pill">
                  <i class="fa-solid fa-shield-halved"></i> ${escapeHtml(movie.ageRating || "PG-13")}
                </span>
                <span class="badge-pill">
                  <i class="fa-regular fa-calendar"></i> ${escapeHtml(movie.year || "2026")}
                </span>
                <span class="badge-pill">
                  <i class="fa-regular fa-clock"></i> ${escapeHtml(movie.duration || "2h 15m")}
                </span>
                <span class="badge-pill">
                  <i class="fa-regular fa-calendar-check"></i> ${escapeHtml(movie.releaseDate || "")}
                </span>
              </div>

              <h1 class="detail-movie-title">
                ${escapeHtml(movie.title)} <span class="detail-year-text">(${escapeHtml(movie.year || "")})</span>
              </h1>
              <div class="detail-genres mb-3">${escapeHtml(genresText)}</div>

              <p class="detail-short-desc mb-4">${escapeHtml(plotText)}</p>

              <ul class="detail-meta-list mb-4">
                <li>
                  <i class="fa-solid fa-user-tie"></i>
                  <span>Director: <strong>${escapeHtml(directorName)}</strong></span>
                </li>
                <li>
                  <i class="fa-solid fa-users"></i>
                  <span>Cast: <strong>${escapeHtml((movie.cast || []).join(", ") || "TBA")}</strong></span>
                </li>
                <li>
                  <i class="fa-solid fa-circle-half-stroke"></i>
                  <span>Runtime: <strong>${escapeHtml(movie.duration || "TBA")}</strong></span>
                </li>
                <li>
                  <i class="fa-solid fa-globe"></i>
                  <span>Language: <strong>${escapeHtml(languageName)}</strong></span>
                </li>
              </ul>

              <div class="detail-action-buttons">
                <button type="button" id="watchTrailerBtn" class="btn-detail-trailer">
                  <i class="fa-solid fa-play"></i> Watch Trailer
                </button>
                <button type="button" id="detailFavBtn" class="btn-detail-fav ${fav ? "is-favorited" : ""}">
                  <i class="${fav ? "fa-solid text-danger" : "fa-regular"} fa-heart"></i>
                  <span>${fav ? "Favorited" : "Add to Favorites"}</span>
                </button>
                <a href="#bookingSection" class="btn-detail-book">
                  <i class="fa-solid fa-ticket"></i> ${isUpcoming ? "Coming Soon Info" : "Book Tickets"}
                </a>
              </div>
            </div>
          </div>

          <div class="about-movie-card mt-4">
            <div class="row g-3 align-items-center">
              <div class="col-12 col-md-9">
                <h4 class="about-movie-heading">
                  <i class="fa-solid fa-clapperboard"></i> About This Movie
                </h4>
                <p class="about-movie-text mb-0">
                  ${escapeHtml(plotText)}
                </p>
              </div>
              <div class="col-12 col-md-3 about-score-box">
                <div class="about-score-number">${escapeHtml(scoreValue)}<small>/10</small></div>
                <div class="about-stars text-warning my-1">
                  <i class="fa-solid fa-star"></i>
                  <i class="fa-solid fa-star"></i>
                  <i class="fa-solid fa-star"></i>
                  <i class="fa-solid fa-star"></i>
                  <i class="fa-solid fa-star"></i>
                </div>
                <div class="about-ratings-count">(${escapeHtml(ratingsCount)})</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    const detailFavBtn = document.getElementById("detailFavBtn");
    if (detailFavBtn) {
      detailFavBtn.addEventListener("click", () => {
        const nowFav = toggleFavorite(movie.id);
        detailFavBtn.classList.toggle("is-favorited", nowFav);
        detailFavBtn.innerHTML = `<i class="${nowFav ? "fa-solid text-danger" : "fa-regular"} fa-heart"></i><span>${nowFav ? "Favorited" : "Add to Favorites"}</span>`;
      });
    }

    const trailerSection = document.getElementById("trailerSection");
    const trailerIframe = document.getElementById("trailerIframe");
    const trailerExternalLink = document.getElementById("trailerExternalLink");
    const watchTrailerBtn = document.getElementById("watchTrailerBtn");
    const closeTrailerBtn = document.getElementById("closeTrailerBtn");

    if (watchTrailerBtn && trailerSection && trailerIframe) {
      watchTrailerBtn.addEventListener("click", () => {
        const vid = movie.trailerId || "YoHD9XEInc0";
        trailerIframe.src = `https://www.youtube.com/embed/${encodeURIComponent(vid)}?autoplay=1`;
        if (trailerExternalLink) {
          trailerExternalLink.href = `https://www.youtube.com/watch?v=${encodeURIComponent(vid)}`;
        }
        trailerSection.classList.remove("d-none");
        trailerSection.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    }
    if (closeTrailerBtn && trailerSection && trailerIframe) {
      closeTrailerBtn.addEventListener("click", () => {
        trailerIframe.src = "";
        trailerSection.classList.add("d-none");
      });
    }

    const bookingSection = document.getElementById("bookingSection");
    const bookingStatusBadge = document.getElementById("bookingStatusBadge");
    if (isUpcoming && bookingSection && bookingStatusBadge) {
      bookingStatusBadge.textContent = `Releasing ${movie.releaseDate || "Soon"}`;
    }

    const cinemaSelect = document.getElementById("bookingCinema");
    const dateInput = document.getElementById("bookingDate");
    const formatSelect = document.getElementById("bookingFormat");
    const ticketTypeSelect = document.getElementById("bookingTicketType");
    const comboSelect = document.getElementById("bookingCombo");
    const showtimePills = document.getElementById("showtimePills");
    const seatGrid = document.getElementById("seatGrid");

    if (cinemaSelect) {
      cinemaSelect.innerHTML = DATA.cinemas
        .map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`)
        .join("");
    }
    if (dateInput) {
      const todayStr = getLocalDate(new Date());
      dateInput.value = params.get("date") || todayStr;
      dateInput.min = todayStr;
    }
    if (formatSelect && DATA.formatPrices[movie.format] !== undefined) {
      formatSelect.value = movie.format;
    }
    if (comboSelect) {
      comboSelect.innerHTML = DATA.combos
        .map(
          c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}${c.price ? ` ($${Number(c.price).toFixed(2)})` : ""}</option>`
        )
        .join("");
      const savedCart = readStorage(STORAGE_KEYS.FNB_CART, []);
      if (Array.isArray(savedCart) && savedCart.length > 0) {
        const cartTotal = savedCart.reduce((s, i) => s + Number(i.price || 0) * Number(i.qty || 1), 0);
        const opt = document.createElement("option");
        opt.value = "custom_fnb";
        opt.textContent = `My F&B Cart (${savedCart.length} items - $${cartTotal.toFixed(2)})`;
        comboSelect.appendChild(opt);
        comboSelect.value = "custom_fnb";
      }
    }

    const showtimes =
      Array.isArray(movie.showtimes) && movie.showtimes.length && movie.showtimes[0] !== "Coming Soon"
        ? movie.showtimes
        : ["11:00 AM", "02:30 PM", "06:00 PM", "08:45 PM"];
    let selectedShowtime = showtimes[0];
    let selectedSeats = [];

    function renderShowtimes() {
      if (!showtimePills) return;
      showtimePills.innerHTML = showtimes
        .map(
          t => `<button type="button" class="showtime-pill ${t === selectedShowtime ? "active" : ""}" data-time="${escapeHtml(t)}">${escapeHtml(t)}</button>`
        )
        .join("");
      showtimePills.querySelectorAll(".showtime-pill").forEach(pill => {
        pill.addEventListener("click", () => {
          selectedShowtime = pill.dataset.time;
          selectedSeats = [];
          renderShowtimes();
          renderSeats();
          updateSummary();
        });
      });
    }

    function getOccupiedSeats() {
      const occupied = new Set(["B4", "B5", "C3", "C4", "D6", "E4", "E5"]);
      const bookings = readStorage(STORAGE_KEYS.BOOKINGS, []);
      const curDate = dateInput ? dateInput.value : "";
      const curCinema = cinemaSelect ? cinemaSelect.value : "";
      bookings.forEach(b => {
        if (
          Number(b.movieId) === Number(movie.id) &&
          b.date === curDate &&
          b.showtime === selectedShowtime &&
          b.cinema === curCinema
        ) {
          (b.seats || []).forEach(s => occupied.add(s));
        }
      });
      return occupied;
    }

    function renderSeats() {
      if (!seatGrid) return;
      const rows = ["A", "B", "C", "D", "E", "F"];
      const occupied = getOccupiedSeats();
      seatGrid.innerHTML = rows
        .map(row => {
          const isVip = row === "E" || row === "F";
          const seatsHtml = Array.from({ length: 8 }, (_, idx) => {
            const seatId = `${row}${idx + 1}`;
            const isOcc = occupied.has(seatId);
            const isSel = selectedSeats.includes(seatId);
            return `<button type="button" class="seat-btn ${isVip ? "vip" : ""} ${isOcc ? "occupied" : ""} ${isSel ? "selected" : ""}" data-seat="${seatId}" ${isOcc ? "disabled" : ""} title="${seatId}${isVip ? " (VIP +$1.00)" : ""}">${seatId}</button>`;
          }).join("");
          return `<div class="seat-row"><span class="seat-row-label">${row}</span>${seatsHtml}</div>`;
        })
        .join("");

      seatGrid.querySelectorAll(".seat-btn:not(:disabled)").forEach(btn => {
        btn.addEventListener("click", () => {
          const seat = btn.dataset.seat;
          if (selectedSeats.includes(seat)) {
            selectedSeats = selectedSeats.filter(s => s !== seat);
          } else {
            selectedSeats.push(seat);
          }
          renderSeats();
          updateSummary();
        });
      });
    }

    function getComboCost() {
      if (!comboSelect) return 0;
      if (comboSelect.value === "custom_fnb") {
        const savedCart = readStorage(STORAGE_KEYS.FNB_CART, []);
        return Array.isArray(savedCart)
          ? savedCart.reduce((s, i) => s + Number(i.price || 0) * Number(i.qty || 1), 0)
          : 0;
      }
      const found = DATA.combos.find(c => c.id === comboSelect.value);
      return found ? Number(found.price || 0) : 0;
    }

    function calculateCosts() {
      const format = formatSelect ? formatSelect.value : "2D";
      const ticketName = ticketTypeSelect ? ticketTypeSelect.value : "Adult";
      const ticketObj =
        DATA.tickets.find(t => t.name === ticketName) ||
        DATA.tickets[1] ||
        DATA.tickets[0] || { basePrice: 5.5, people: 1 };
      const formatExtra = Number(DATA.formatPrices[format] || 0);
      const people = Math.max(1, Number(ticketObj.people || 1));
      const unitSeatPrice = Number(ticketObj.basePrice || 0) / people + formatExtra;
      const vipSurcharge = selectedSeats.filter(s => s.startsWith("E") || s.startsWith("F")).length * 1.0;
      const ticketCost = selectedSeats.length * unitSeatPrice + vipSurcharge;
      const comboCost = selectedSeats.length > 0 ? getComboCost() : 0;
      return { ticketCost, comboCost, total: ticketCost + comboCost };
    }

    function updateSummary() {
      const { ticketCost, comboCost, total } = calculateCosts();
      setTextById("summaryMovie", movie.title);
      setTextById("summaryCinema", cinemaSelect ? cinemaSelect.value : "-");
      setTextById("summaryDateTime", `${dateInput ? dateInput.value : ""} • ${selectedShowtime}`);
      setTextById("summarySeats", selectedSeats.length ? selectedSeats.join(", ") : "None");
      setTextById("summaryTicketCost", `$${ticketCost.toFixed(2)}`);
      setTextById("summaryComboCost", `$${comboCost.toFixed(2)}`);
      setTextById("summaryTotal", `$${total.toFixed(2)}`);
    }

    [cinemaSelect, dateInput, formatSelect, ticketTypeSelect, comboSelect].forEach(el => {
      if (el) {
        el.addEventListener("change", () => {
          renderSeats();
          updateSummary();
        });
      }
    });

    const confirmBtn = document.getElementById("confirmBookingBtn");
    if (confirmBtn) {
      confirmBtn.addEventListener("click", () => {
        if (selectedSeats.length === 0) {
          showToast("Please select at least 1 seat first!");
          return;
        }
        const nameInput = document.getElementById("customerName");
        const phoneInput = document.getElementById("customerPhone");
        const customerName = (nameInput && nameInput.value.trim()) || "Guest";
        const customerPhone = (phoneInput && phoneInput.value.trim()) || "Counter Pickup";
        const { total } = calculateCosts();
        const booking = {
          bookingCode: "RC-" + Math.floor(100000 + Math.random() * 900000),
          movieId: movie.id,
          movieTitle: movie.title,
          cinema: cinemaSelect ? cinemaSelect.value : DATA.cinemas[0],
          date: dateInput ? dateInput.value : getLocalDate(new Date()),
          showtime: selectedShowtime,
          format: formatSelect ? formatSelect.value : movie.format || "2D",
          ticketType: ticketTypeSelect ? ticketTypeSelect.value : "Adult",
          seats: [...selectedSeats],
          combo:
            comboSelect && comboSelect.selectedIndex >= 0
              ? comboSelect.options[comboSelect.selectedIndex].text
              : "None",
          customerName,
          customerPhone,
          total,
          createdAt: new Date().toISOString()
        };

        const bookings = readStorage(STORAGE_KEYS.BOOKINGS, []);
        bookings.unshift(booking);
        writeStorage(STORAGE_KEYS.BOOKINGS, bookings);
        syncBellBadge();

        const receiptBody = document.getElementById("bookingReceiptBody");
        if (receiptBody) {
          receiptBody.innerHTML = `
            <div class="p-3 rounded border border-secondary bg-black bg-opacity-25">
              <div class="d-flex justify-content-between mb-2">
                <span class="text-secondary">Booking ID:</span>
                <strong class="text-warning">${escapeHtml(booking.bookingCode)}</strong>
              </div>
              <div class="d-flex justify-content-between mb-2">
                <span class="text-secondary">Movie:</span>
                <strong>${escapeHtml(booking.movieTitle)} (${escapeHtml(booking.format)})</strong>
              </div>
              <div class="d-flex justify-content-between mb-2">
                <span class="text-secondary">Cinema:</span>
                <strong class="text-end">${escapeHtml(booking.cinema)}</strong>
              </div>
              <div class="d-flex justify-content-between mb-2">
                <span class="text-secondary">Showtime:</span>
                <strong>${escapeHtml(booking.date)} • ${escapeHtml(booking.showtime)}</strong>
              </div>
              <div class="d-flex justify-content-between mb-2">
                <span class="text-secondary">Seats:</span>
                <strong class="text-warning">${escapeHtml(booking.seats.join(", "))}</strong>
              </div>
              <div class="d-flex justify-content-between mb-2">
                <span class="text-secondary">Guest:</span>
                <strong>${escapeHtml(booking.customerName)} (${escapeHtml(booking.customerPhone)})</strong>
              </div>
              <hr class="border-secondary">
              <div class="d-flex justify-content-between fs-5">
                <strong>Total Paid / Due:</strong>
                <strong class="text-success">$${Number(booking.total).toFixed(2)}</strong>
              </div>
            </div>
          `;
        }

        selectedSeats = [];
        renderSeats();
        updateSummary();

        const receiptModal = document.getElementById("bookingReceiptModal");
        if (receiptModal && window.bootstrap && window.bootstrap.Modal) {
          setBackgroundScrollLocked(true);
          window.bootstrap.Modal.getOrCreateInstance(receiptModal).show();
        } else {
          showToast(`Booking ${booking.bookingCode} confirmed!`);
        }
      });
    }

    renderShowtimes();
    renderSeats();
    updateSummary();

    // Related Movies
    const relatedEl = document.getElementById("relatedMoviesContainer");
    if (relatedEl) {
      const movieGenres = Array.isArray(movie.genres) ? movie.genres : [];
      const related = DATA.movies
        .filter(m => Number(m.id) !== Number(movie.id))
        .sort((a, b) => {
          const aMatch = (a.genres || []).some(g => movieGenres.includes(g)) ? 1 : 0;
          const bMatch = (b.genres || []).some(g => movieGenres.includes(g)) ? 1 : 0;
          return bMatch - aMatch;
        })
        .slice(0, 4);
      relatedEl.innerHTML = related.map(m => createListCard(m)).join("");
      bindFavoriteButtons(relatedEl);
    }
  }

  // ---------- Initialize App ----------
  document.addEventListener("DOMContentLoaded", () => {
    initGlobalUI();
    initHomePage();
    initMovieListingPages();
    initTicketPage();
    initLocationPage();
    initFnBPage();
    initContactPage();
    initMovieDetailPage();
  });
})();