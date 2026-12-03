/**
 * MUTANT.NEXUS - Lógica Principal
 * - Consumo de Mocha.api (CRUD completo) + Marvel API (Imágenes/Stats)
 * - Likes, Favoritos (con sección dedicada) y Comentarios persistentes
 * - Actualización incremental del DOM (sin refrescar página ni re-consultar toda la API)
 */

let roster = [];
let currentFilter = "all";
let selectedHeroId = null;
let currentProfileCache = null;

// Referencias al DOM
const gridContainer = document.getElementById("mutants-grid");
const statFiles = document.getElementById("stat-files");
const statFavs = document.getElementById("stat-favs");
const sectionTitleHud = document.getElementById("section-title-hud");

// =========================================================
// 1. GESTIÓN DE PERFIL DE JUGADOR (MOCHA.API)
// =========================================================
async function loadPlayerProfile() {
    try {
        const savedProfile = await MutantAPI.getPlayerProfile();
        if (savedProfile) {
            currentProfileCache = savedProfile;
            renderProfileDOM(savedProfile);
        }
    } catch (error) {
        console.warn("Cargando perfil por defecto:", error.message);
    }
}

function renderProfileDOM(profile) {
    document.getElementById("display-username").textContent = profile.username;
    document.getElementById("display-fullname").textContent = profile.fullname;
    document.getElementById("display-bio").textContent = profile.bio;
    document.getElementById("display-location").textContent = profile.location;
    document.getElementById("profile-avatar").src = profile.avatar;
}

// =========================================================
// 2. CONSTRUCCIÓN DE TARJETA INDIVIDUAL (SIN RE-FETCH GLOBAL)
// =========================================================
async function buildCompleteHero(apiRecord) {
    const marvelData = await MutantAPI.fetchMarvelDetails(apiRecord.marvelId);
    return {
        recordId: apiRecord.id,
        marvelId: Number(apiRecord.marvelId),
        name: marvelData.name,
        realName: marvelData.realName,
        image: marvelData.image,
        threat: apiRecord.threat,
        role: apiRecord.role,
        power: marvelData.power,
        combat: marvelData.combat,
        likes: Number(apiRecord.likes) || 0,
        isFavorite: Boolean(apiRecord.isFavorite),
        comments: Array.isArray(apiRecord.comments) ? apiRecord.comments : []
    };
}

function createCardElement(hero) {
    const card = document.createElement("article");
    card.className = `hero-card ${selectedHeroId === hero.recordId ? "selected" : ""}`;
    card.dataset.recordId = hero.recordId;
    card.dataset.threat = hero.threat;

    card.innerHTML = `
        <button type="button" class="btn-fav-card ${hero.isFavorite ? "active" : ""}" title="Agregar a Favoritos">★</button>
        <button type="button" class="btn-edit-card" title="Editar expediente">✎</button>
        <button type="button" class="btn-remove-card" title="Eliminar expediente">✕</button>
        <img src="${hero.image}" alt="${hero.name}" loading="lazy">
        <div class="card-hud-overlay">
            <span class="card-class">CLASE ${hero.threat} // ID-${hero.marvelId}</span>
            <h4 class="card-title">${hero.name.toUpperCase()}</h4>
            <p class="card-sub">${hero.role}</p>
            <div class="card-social-bar">
                <button type="button" class="btn-social btn-like ${hero.likes > 0 ? "liked" : ""}" title="Dar Like">
                    ♥ <span class="like-count">${hero.likes}</span>
                </button>
                <button type="button" class="btn-social btn-comment" title="Comentar expediente">
                    💬 <span class="comment-count">${hero.comments.length}</span>
                </button>
            </div>
        </div>
    `;

    // Evento: Seleccionar personaje
    card.addEventListener("click", (e) => {
        if (e.target.closest("button")) return;
        selectCharacter(hero, card);
    });

    // Evento: Marcar/Desmarcar Favorito
    card.querySelector(".btn-fav-card").addEventListener("click", () => {
        toggleFavorite(hero);
    });

    // Evento: Dar Like (Corazón)
    card.querySelector(".btn-like").addEventListener("click", () => {
        addLike(hero, card);
    });

    // Evento: Abrir Modal de Comentarios
    card.querySelector(".btn-comment").addEventListener("click", () => {
        openCommentsModal(hero);
    });

    // Evento: Abrir modal de edición (Cambios)
    card.querySelector(".btn-edit-card").addEventListener("click", () => {
        openEditModal(hero);
    });

    // Evento: Eliminar tarjeta (Bajas)
    card.querySelector(".btn-remove-card").addEventListener("click", () => {
        removeCharacter(hero.recordId, hero.name);
    });

    return card;
}

// =========================================================
// 3. CARGA INICIAL Y RENDERIZADO DE CUADRÍCULA / FAVORITOS
// =========================================================
async function initGridFromAPI() {
    gridContainer.innerHTML = `<p style="color: var(--cyan); grid-column: 1/-1; text-align:center;">Sincronizando expedientes con Mocha.api y Marvel...</p>`;

    try {
        const rawRecords = await MutantAPI.getAllMutants();
        roster = await Promise.all(rawRecords.map(buildCompleteHero));
        updateCounters();
        renderFilteredGrid();
    } catch (error) {
        gridContainer.innerHTML = `<p style="color: var(--magenta); grid-column: 1/-1; text-align:center;">Error de conexión con Mocha.api. Verifica tu URL.</p>`;
    }
}

function updateCounters() {
    const favCount = roster.filter(m => m.isFavorite).length;
    if (statFavs) statFavs.textContent = favCount;

    const filteredCount = getFilteredRoster().length;
    statFiles.textContent = filteredCount;
}

function getFilteredRoster() {
    if (currentFilter === "all") return roster;
    if (currentFilter === "favorites") return roster.filter(m => m.isFavorite);
    return roster.filter(m => m.threat === currentFilter);
}

function renderFilteredGrid() {
    const filteredRoster = getFilteredRoster();
    updateCounters();

    if (sectionTitleHud) {
        sectionTitleHud.textContent = currentFilter === "favorites"
            ? "SECCIÓN DE FAVORITOS // ESCUADRÓN ÉLITE"
            : "SELECCIÓN DE AGENTE // REGISTRO DE MUTANTES";
    }

    gridContainer.innerHTML = "";

    if (filteredRoster.length === 0) {
        const emptyMsg = currentFilter === "favorites"
            ? "Aún no tienes cartas en Favoritos. Pulsa la estrella (★) en cualquier carta para agregarla."
            : "No hay expedientes en esta categoría.";
        gridContainer.innerHTML = `<p style="color: var(--text-muted); grid-column: 1/-1; text-align:center;">${emptyMsg}</p>`;
        return;
    }

    filteredRoster.forEach((hero, index) => {
        const card = createCardElement(hero);
        gridContainer.appendChild(card);

        if (index === 0 && !selectedHeroId) {
            selectCharacter(hero, card);
        }
    });
}

// =========================================================
// 4. INTERACCIONES: LIKE, FAVORITOS Y COMENTARIOS (PUT)
// =========================================================
function buildApiPayload(hero) {
    return {
        marvelId: hero.marvelId,
        threat: hero.threat,
        role: hero.role,
        likes: hero.likes,
        isFavorite: hero.isFavorite,
        comments: hero.comments
    };
}

async function addLike(hero, cardEl) {
    hero.likes += 1;
    const likeBtn = cardEl.querySelector(".btn-like");
    likeBtn.classList.add("liked");
    likeBtn.querySelector(".like-count").textContent = hero.likes;

    try {
        await MutantAPI.updateMutant(hero.recordId, buildApiPayload(hero));
    } catch (error) {
        hero.likes -= 1;
        likeBtn.querySelector(".like-count").textContent = hero.likes;
    }
}

async function toggleFavorite(hero) {
    hero.isFavorite = !hero.isFavorite;
    updateCounters();

    // Si estamos dentro de la sección Favoritos y se quita la estrella, re-renderizamos desde memoria
    if (currentFilter === "favorites" && !hero.isFavorite) {
        renderFilteredGrid();
    } else {
        const cardEl = gridContainer.querySelector(`[data-record-id="${hero.recordId}"]`);
        if (cardEl) {
            cardEl.querySelector(".btn-fav-card").classList.toggle("active", hero.isFavorite);
        }
    }

    try {
        await MutantAPI.updateMutant(hero.recordId, buildApiPayload(hero));
    } catch (error) {
        hero.isFavorite = !hero.isFavorite;
        updateCounters();
        renderFilteredGrid();
    }
}

function openCommentsModal(hero) {
    document.getElementById("comment-record-id").value = hero.recordId;
    document.getElementById("comments-modal-title").textContent = `// BITÁCORA: ${hero.name.toUpperCase()}`;
    document.getElementById("input-comment").value = "";
    document.getElementById("comment-error").style.display = "none";
    renderCommentsList(hero);
    document.getElementById("modal-comments").classList.remove("hidden");
}

function renderCommentsList(hero) {
    const listEl = document.getElementById("comments-list");
    if (!hero.comments || hero.comments.length === 0) {
        listEl.innerHTML = `<p style="color: var(--text-muted); font-size: 0.85rem;">Sin reportes tácticos aún. Sé el primero en comentar.</p>`;
        return;
    }

    listEl.innerHTML = hero.comments.map(c => `
        <div class="comment-item">
            <div class="comment-meta">${c.author} • ${c.date}</div>
            <div>${c.text}</div>
        </div>
    `).join("");
}

// =========================================================
// 5. VISOR HUD DE PERSONAJE ACTIVO
// =========================================================
function selectCharacter(hero, cardElement) {
    selectedHeroId = hero.recordId;
    document.querySelectorAll(".hero-card").forEach(c => c.classList.remove("selected"));
    if (cardElement) cardElement.classList.add("selected");

    document.getElementById("active-hero-name").textContent = `${hero.name.toUpperCase()} (${hero.realName})`;
    document.getElementById("active-hero-power").textContent = `Especialidad: ${hero.role} | Nivel de Amenaza: ${hero.threat}`;
    document.getElementById("bar-power").style.width = `${hero.power}%`;
    document.getElementById("bar-combat").style.width = `${hero.combat}%`;
}

// =========================================================
// 6. OPERACIONES CRUD CON VALIDACIÓN Y SIN RECARGAR TODO
// =========================================================
async function removeCharacter(recordId, heroName) {
    const confirmado = confirm(`¿Confirmas dar de baja el expediente de ${heroName.toUpperCase()}?`);
    if (!confirmado) return;

    try {
        await MutantAPI.deleteMutant(recordId);
        roster = roster.filter(item => item.recordId !== recordId);
        const cardToRemove = gridContainer.querySelector(`[data-record-id="${recordId}"]`);
        if (cardToRemove) cardToRemove.remove();

        updateCounters();
        if (selectedHeroId === recordId) selectedHeroId = null;
    } catch (error) {
        alert("No se pudo eliminar el registro en Mocha.api.");
    }
}

function openEditModal(hero) {
    document.getElementById("edit-record-id").value = hero.recordId;
    document.getElementById("edit-threat").value = hero.threat;
    document.getElementById("edit-role").value = hero.role;
    document.getElementById("edit-error").style.display = "none";
    document.getElementById("modal-edit-card").classList.remove("hidden");
}

// =========================================================
// 7. EVENTOS Y VALIDACIONES DE FORMULARIOS
// =========================================================
document.addEventListener("DOMContentLoaded", () => {
    loadPlayerProfile();
    initGridFromAPI();

    // --- MODAL PERFIL ---
    document.getElementById("btn-edit-profile").addEventListener("click", () => {
        document.getElementById("input-username").value = document.getElementById("display-username").textContent.trim();
        document.getElementById("input-fullname").value = document.getElementById("display-fullname").textContent.trim();
        document.getElementById("input-bio").value = document.getElementById("display-bio").textContent.trim();
        document.getElementById("input-location").value = document.getElementById("display-location").textContent.trim();
        document.getElementById("input-avatar").value = document.getElementById("profile-avatar").src;
        document.getElementById("profile-error").style.display = "none";
        document.getElementById("modal-profile").classList.remove("hidden");
    });

    document.getElementById("form-profile").addEventListener("submit", async (e) => {
        e.preventDefault();
        const errorBox = document.getElementById("profile-error");
        const submitBtn = document.getElementById("btn-save-profile");

        const updatedProfile = {
            username: document.getElementById("input-username").value.trim(),
            fullname: document.getElementById("input-fullname").value.trim(),
            bio: document.getElementById("input-bio").value.trim(),
            location: document.getElementById("input-location").value.trim(),
            avatar: document.getElementById("input-avatar").value
        };

        if (updatedProfile.username.length < 3 || updatedProfile.fullname.length < 3 || !updatedProfile.bio || !updatedProfile.location) {
            errorBox.textContent = "⚠ Todos los campos son obligatorios (mínimo 3 caracteres).";
            errorBox.style.display = "block";
            return;
        }

        if (currentProfileCache &&
            currentProfileCache.username === updatedProfile.username &&
            currentProfileCache.fullname === updatedProfile.fullname &&
            currentProfileCache.bio === updatedProfile.bio &&
            currentProfileCache.location === updatedProfile.location &&
            currentProfileCache.avatar === updatedProfile.avatar) {
            document.getElementById("modal-profile").classList.add("hidden");
            return;
        }

        try {
            submitBtn.disabled = true;
            submitBtn.textContent = "GUARDANDO...";
            const saved = await MutantAPI.savePlayerProfile(updatedProfile);
            currentProfileCache = saved;
            renderProfileDOM(saved);
            document.getElementById("modal-profile").classList.add("hidden");
        } catch (err) {
            errorBox.textContent = "⚠ Error al conectar con Mocha.api.";
            errorBox.style.display = "block";
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = "GUARDAR DATOS EN MOCHA.API";
        }
    });

    // --- MODAL ALTAS (POST) ---
    document.getElementById("btn-open-add").addEventListener("click", () => {
        document.getElementById("input-role").value = "";
        document.getElementById("add-error").style.display = "none";
        document.getElementById("modal-add").classList.remove("hidden");
    });

    document.getElementById("form-add-mutant").addEventListener("submit", async (e) => {
        e.preventDefault();
        const errorBox = document.getElementById("add-error");
        const submitBtn = document.getElementById("btn-submit-mutant");

        const marvelId = parseInt(document.getElementById("select-marvel-hero").value, 10);
        const threat = document.getElementById("select-threat").value;
        const role = document.getElementById("input-role").value.trim();

        if (role.length < 4) {
            errorBox.textContent = "⚠ Ingresa una especialidad válida (mínimo 4 caracteres).";
            errorBox.style.display = "block";
            return;
        }

        if (roster.some(m => m.marvelId === marvelId)) {
            errorBox.textContent = "⚠ Este agente ya se encuentra activo en tu escuadrón.";
            errorBox.style.display = "block";
            return;
        }

        try {
            submitBtn.disabled = true;
            submitBtn.textContent = "RECLUTANDO...";

            const createdRecord = await MutantAPI.createMutant({
                marvelId,
                threat,
                role,
                likes: 0,
                isFavorite: false,
                comments: []
            });
            const newHero = await buildCompleteHero(createdRecord);
            roster.unshift(newHero);

            if (currentFilter === "all" || currentFilter === newHero.threat) {
                const newCardEl = createCardElement(newHero);
                gridContainer.prepend(newCardEl);
                selectCharacter(newHero, newCardEl);
            }

            updateCounters();
            document.getElementById("modal-add").classList.add("hidden");
        } catch (err) {
            errorBox.textContent = "⚠ Error al guardar en Mocha.api.";
            errorBox.style.display = "block";
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = "INCORPORAR AL ESCUADRÓN";
        }
    });

    // --- MODAL CAMBIOS (PUT) ---
    document.getElementById("form-edit-mutant").addEventListener("submit", async (e) => {
        e.preventDefault();
        const errorBox = document.getElementById("edit-error");
        const submitBtn = document.getElementById("btn-update-mutant");

        const recordId = document.getElementById("edit-record-id").value;
        const threat = document.getElementById("edit-threat").value;
        const role = document.getElementById("edit-role").value.trim();

        if (role.length < 4) {
            errorBox.textContent = "⚠ La especialidad debe tener al menos 4 caracteres.";
            errorBox.style.display = "block";
            return;
        }

        const existingHero = roster.find(h => h.recordId === recordId);
        if (existingHero && existingHero.threat === threat && existingHero.role === role) {
            document.getElementById("modal-edit-card").classList.add("hidden");
            return;
        }

        try {
            submitBtn.disabled = true;
            submitBtn.textContent = "ACTUALIZANDO...";

            existingHero.threat = threat;
            existingHero.role = role;

            await MutantAPI.updateMutant(recordId, buildApiPayload(existingHero));

            const oldCard = gridContainer.querySelector(`[data-record-id="${recordId}"]`);
            if (oldCard) {
                const updatedCard = createCardElement(existingHero);
                oldCard.replaceWith(updatedCard);
                if (selectedHeroId === recordId) selectCharacter(existingHero, updatedCard);
            }

            document.getElementById("modal-edit-card").classList.add("hidden");
        } catch (err) {
            errorBox.textContent = "⚠ Error al actualizar en Mocha.api.";
            errorBox.style.display = "block";
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = "ACTUALIZAR EXPEDIENTE";
        }
    });

    // --- MODAL COMENTARIOS (PUT) ---
    document.getElementById("form-comment").addEventListener("submit", async (e) => {
        e.preventDefault();
        const errorBox = document.getElementById("comment-error");
        const submitBtn = document.getElementById("btn-submit-comment");
        const recordId = document.getElementById("comment-record-id").value;
        const text = document.getElementById("input-comment").value.trim();

        // VALIDACIÓN: Evitar llamadas con comentarios vacíos o muy cortos
        if (text.length < 2) {
            errorBox.textContent = "⚠ Escribe un comentario válido antes de publicar.";
            errorBox.style.display = "block";
            return;
        }

        const hero = roster.find(h => h.recordId === recordId);
        if (!hero) return;

        const author = document.getElementById("display-username").textContent.trim() || "Agente";
        const newComment = {
            author,
            text,
            date: new Date().toLocaleDateString("es-MX")
        };

        try {
            submitBtn.disabled = true;
            submitBtn.textContent = "PUBLICANDO...";

            hero.comments.push(newComment);
            await MutantAPI.updateMutant(recordId, buildApiPayload(hero));

            renderCommentsList(hero);
            document.getElementById("input-comment").value = "";
            errorBox.style.display = "none";

            // Actualizar contador de comentarios solo en esa tarjeta
            const cardEl = gridContainer.querySelector(`[data-record-id="${recordId}"]`);
            if (cardEl) {
                cardEl.querySelector(".comment-count").textContent = hero.comments.length;
            }
        } catch (err) {
            hero.comments.pop();
            errorBox.textContent = "⚠ Error al guardar el comentario en la API.";
            errorBox.style.display = "block";
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = "PUBLICAR COMENTARIO";
        }
    });

    // Cerrar modales
    document.querySelectorAll(".close-modal").forEach(btn => {
        btn.addEventListener("click", () => {
            document.getElementById(btn.dataset.close).classList.add("hidden");
        });
    });

    // Filtros circulares (incluye la nueva sección Favoritos)
    document.querySelectorAll(".sys-item[data-filter]").forEach(btn => {
        btn.addEventListener("click", () => {
            document.querySelectorAll(".sys-item").forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            currentFilter = btn.dataset.filter;
            renderFilteredGrid();
        });
    });

    // Botón Genosha: Sincronizar manualmente con Mocha.api
    document.getElementById("btn-reset-data").addEventListener("click", () => {
        currentFilter = "all";
        selectedHeroId = null;
        document.querySelectorAll(".sys-item").forEach(b => b.classList.remove("active"));
        document.querySelector('.sys-item[data-filter="all"]').classList.add("active");
        initGridFromAPI();
    });
}); 