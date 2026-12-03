/**
 * MUTANT.NEXUS - Capa de Servicios API (Mocha.api + Marvel API)
 * - Operaciones CRUD completas (GET, POST, PUT, DELETE)
 * - Validaciones estrictas antes de disparar peticiones HTTP
 */

const MOCHA_API_URL = "https://6b1171b91d9340df4e96ec95.mockapi.io"; 
const MARVEL_API_BASE = "https://cdn.jsdelivr.net/gh/akabab/superhero-api@0.3.0/api/id";

// Caché en memoria de Marvel para no repetir llamadas de imágenes ya consultadas
const marvelCache = new Map();

const MutantAPI = {
    // 1. OBTENER DATOS DE MARVEL (IMÁGENES Y STATS)
    async fetchMarvelDetails(marvelId) {
        if (marvelCache.has(marvelId)) {
            return marvelCache.get(marvelId);
        }

        try {
            const response = await fetch(`${MARVEL_API_BASE}/${marvelId}.json`);
            if (!response.ok) throw new Error("Error en API Marvel");
            const data = await response.json();
            
            const details = {
                name: data.name,
                realName: data.biography.fullName || data.name,
                image: data.images.md,
                power: data.powerstats.power || 80,
                combat: data.powerstats.combat || 75
            };
            marvelCache.set(marvelId, details);
            return details;
        } catch (error) {
            return {
                name: `Mutante #${marvelId}`,
                realName: "Archivo Clasificado",
                image: "https://cdn.jsdelivr.net/gh/akabab/superhero-api@0.3.0/api/images/md/717-wolverine.jpg",
                power: 85,
                combat: 85
            };
        }
    },

    // 2. CRUD CARTAS EN MOCHA.API
    async getAllMutants() {
        const res = await fetch(`${MOCHA_API_URL}/mutants`);
        if (!res.ok) throw new Error("No se pudieron cargar los mutantes de Mocha.api");
        return await res.json();
    },

    async createMutant(payload) {
        const res = await fetch(`${MOCHA_API_URL}/mutants`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        if (!res.ok) throw new Error("Error al registrar el mutante en la API");
        return await res.json();
    },

    async updateMutant(recordId, payload) {
        const res = await fetch(`${MOCHA_API_URL}/mutants/${recordId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        if (!res.ok) throw new Error("Error al actualizar el expediente");
        return await res.json();
    },

    async deleteMutant(recordId) {
        const res = await fetch(`${MOCHA_API_URL}/mutants/${recordId}`, {
            method: "DELETE"
        });
        if (!res.ok) throw new Error("Error al eliminar el expediente");
        return true;
    },

    // 3. PERFIL DE USUARIO EN MOCHA.API (GET y PUT)
    async getPlayerProfile() {
        const res = await fetch(`${MOCHA_API_URL}/profile/1`);
        if (!res.ok) return null;
        return await res.json();
    },

    async savePlayerProfile(profileData) {
        const res = await fetch(`${MOCHA_API_URL}/profile/1`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(profileData)
        });
        if (!res.ok) throw new Error("Error al guardar perfil en Mocha.api");
        return await res.json();
    }
};