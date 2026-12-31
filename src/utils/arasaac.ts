/*
 * Copyright (C) 2024-2026 Luis Vilela Acuña <contacto@edumind.es>
 * Author: Luis Vilela Acuña
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

import type { Pictogram } from '../store/boardStore';

const ARASAAC_API_BASE = 'https://api.arasaac.org/v1/pictograms';
const ARASAAC_STATIC_BASE = 'https://static.arasaac.org/pictograms';

interface ArasaacKeyword {
    keyword?: string;
    plural?: string;
}

interface ArasaacSearchResult {
    _id: number;
    keywords?: ArasaacKeyword[];
}

type TipoBusqueda = 'search' | 'bestsearch';

/** Pictograma a partir de su ID de ARASAAC, sin consultar la API (la URL es fija). */
export function pictogramFromId(id: number, title = ''): Pictogram {
    return {
        id,
        title: title || `ARASAAC ${id}`,
        url: `${ARASAAC_STATIC_BASE}/${id}/${id}_500.png`,
    };
}

/**
 * Respuestas ya pedidas en esta sesión (por URL). Un tablero suele repetir
 * términos («recoger», «sentarse»…): así cada consulta sale una sola vez.
 * Los fallos de red no se guardan, para poder reintentar.
 */
const peticionesHechas = new Map<string, Promise<ArasaacSearchResult[] | null>>();

/** Solo para pruebas: vacía la memoria de consultas. */
export function vaciarMemoriaDeBusquedas(): void {
    peticionesHechas.clear();
}

/** Tiempo máximo de espera por consulta: sin red, crear el tablero no puede quedarse colgado. */
const ESPERA_MAXIMA_MS = 8000;

/**
 * Consulta a la API de ARASAAC. `bestsearch` solo devuelve pictogramas cuya
 * palabra clave coincide exactamente con el texto (y responde 404 si no hay);
 * `search` es una búsqueda amplia por palabras, con mucho ruido.
 *
 * Devuelve `null` si ARASAAC no ha contestado como debe (sin red, tiempo
 * agotado, error del servidor o respuesta que no es una lista): quien llama
 * debe dejar de preguntar, porque las consultas siguientes fallarían igual.
 * Un 404 no es un fallo: significa «no hay pictograma para ese texto».
 */
function pedirPictogramas(tipo: TipoBusqueda, texto: string): Promise<ArasaacSearchResult[] | null> {
    const url = `${ARASAAC_API_BASE}/es/${tipo}/${encodeURIComponent(texto)}`;
    const previa = peticionesHechas.get(url);
    if (previa) return previa;

    const peticion = (async () => {
        try {
            const limite = typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
                ? { signal: AbortSignal.timeout(ESPERA_MAXIMA_MS) }
                : undefined;
            const res = await fetch(url, limite);
            if (res.status === 404) return [];
            if (!res.ok) throw new Error(`ARASAAC respondió ${res.status}`);
            const data: unknown = await res.json();
            if (!Array.isArray(data)) throw new Error('ARASAAC devolvió algo que no es una lista');
            return data as ArasaacSearchResult[];
        } catch (e) {
            console.error('ARASAAC Search Error:', e);
            peticionesHechas.delete(url);
            return null;
        }
    })();
    peticionesHechas.set(url, peticion);
    return peticion;
}

export async function searchPictograms(query: string): Promise<Pictogram[]> {
    if (!query || query.length < 2) return [];
    const data = await pedirPictogramas('search', query);
    return (data ?? []).map(p => pictogramFromId(p._id, query));
}

// Palabras que no ayudan a decidir qué pictograma representa una frase.
const PALABRAS_VACIAS = new Set([
    'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'lo', 'al', 'del',
    'de', 'a', 'en', 'con', 'por', 'para', 'sin', 'sobre', 'entre', 'hasta', 'desde',
    'y', 'e', 'o', 'u', 'que', 'se', 'me', 'te', 'nos', 'le', 'les',
    'mi', 'mis', 'tu', 'tus', 'su', 'sus', 'muy', 'mas',
]);

/** Minúsculas y sin tildes (la «ñ» se conserva: «año» no es «ano»). */
function sinTildes(texto: string): string {
    return texto
        .toLowerCase()
        .split('ñ')
        .map(trozo => trozo.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))
        .join('ñ');
}

/** Quita la numeración de lista («1. Leer»), los signos de puntuación y los espacios sobrantes. */
function limpiarFrase(texto: string): string {
    return texto
        .replace(/^\s*\d+[.)]\s+/, '')
        .replace(/[.,;:¡!¿?()[\]{}«»"“”'*_#]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

/** «lavarse» → «lavar», «irse» → «ir». Solo infinitivos; el resto queda igual. */
function sinReflexivo(palabra: string): string {
    return palabra.replace(/([aeiáéí]r)se$/i, '$1');
}

/** Forma reducida para comparar palabras: sin tildes, sin «-se» y sin plural. */
function raiz(palabra: string): string {
    const base = sinReflexivo(sinTildes(palabra));
    if (base.length > 4 && base.endsWith('es')) return base.slice(0, -2);
    if (base.length > 3 && base.endsWith('s')) return base.slice(0, -1);
    return base;
}

/** ¿Son la misma palabra? Iguales de raíz o casi («lavar»/«lavado», «cepillar»/«cepillo»). */
function mismaPalabra(a: string, b: string): boolean {
    const ra = raiz(a);
    const rb = raiz(b);
    if (ra === rb) return true;
    let comun = 0;
    while (comun < ra.length && comun < rb.length && ra[comun] === rb[comun]) comun++;
    return comun >= 4 && comun >= Math.max(ra.length, rb.length) - 2;
}

/** Palabras con significado de un texto, en su orden. */
function palabrasConContenido(texto: string): string[] {
    return sinTildes(texto)
        .split(/[^a-zñ0-9]+/)
        .filter(palabra => palabra.length > 0 && !PALABRAS_VACIAS.has(palabra));
}

/**
 * Elige, entre los resultados de la búsqueda amplia, el pictograma que de
 * verdad corresponde a la frase: alguna de sus palabras clave tiene que estar
 * hecha SOLO de palabras de la frase («beber» vale para «Beber agua»;
 * «prohibido beber durante el embarazo», no). Gana la que cubre más palabras
 * de la frase; a igualdad, la que nombra el objeto (última palabra con
 * contenido: los verbos sueltos son ambiguos, «pegar» también es golpear);
 * después, el orden de ARASAAC. Si ninguna coincide, no se elige nada.
 */
export function elegirPorPalabrasClave(resultados: ArasaacSearchResult[], frase: string): ArasaacSearchResult | null {
    const deLaFrase = palabrasConContenido(frase);
    if (deLaFrase.length === 0) return null;
    const objeto = deLaFrase[deLaFrase.length - 1];

    let mejor: ArasaacSearchResult | null = null;
    let mejorNota = 0;

    for (const resultado of resultados) {
        for (const clave of resultado.keywords ?? []) {
            for (const texto of [clave.keyword, clave.plural]) {
                if (!texto) continue;
                const deLaClave = palabrasConContenido(texto);
                if (deLaClave.length === 0) continue;
                const todasEnLaFrase = deLaClave.every(p => deLaFrase.some(f => mismaPalabra(p, f)));
                if (!todasEnLaFrase) continue;

                const cubiertas = deLaFrase.filter(f => deLaClave.some(p => mismaPalabra(p, f))).length;
                const nombraElObjeto = deLaClave.some(p => mismaPalabra(p, objeto));
                const nota = cubiertas * 2 + (nombraElObjeto ? 1 : 0);
                if (nota > mejorNota) {
                    mejorNota = nota;
                    mejor = resultado;
                }
            }
        }
    }
    return mejor;
}

/**
 * Busca el pictograma de un término en cascada, con cuatro consultas como
 * máximo y parando en la primera que acierta:
 *
 *  1. `bestsearch` con la frase tal cual («Colgar la mochila»).
 *  2. `bestsearch` sin el «-se» reflexivo («Lavarse las manos» → «lavar las
 *     manos»). Los artículos se conservan: las palabras clave de ARASAAC los
 *     llevan y sin ellos no coincide ninguna.
 *  3. `search` con la frase, eligiendo por coincidencia de palabras clave
 *     (ver `elegirPorPalabrasClave`), no el primer resultado.
 *  4. `bestsearch` con la palabra principal (el objeto de la frase).
 *
 * Si nada coincide de verdad devuelve `null`: mejor un paso sin pictograma
 * (el docente puede elegirlo a mano en la ficha) que uno absurdo.
 */
export async function getBestPictogramMatch(term: string): Promise<Pictogram | null> {
    return (await buscarEnCascada(term)).pictograma;
}

interface ResultadoDeBusqueda {
    pictograma: Pictogram | null;
    /** ARASAAC no ha contestado (sin red, error): no merece la pena seguir preguntando. */
    sinServicio: boolean;
}

/**
 * La cascada de `getBestPictogramMatch`. Si una consulta falla por la red o
 * por el servidor, se corta ahí: no se lanzan las demás consultas del término
 * y se avisa con `sinServicio` para que tampoco se busquen los términos
 * siguientes del tablero.
 */
async function buscarEnCascada(term: string): Promise<ResultadoDeBusqueda> {
    const sinPictograma: ResultadoDeBusqueda = { pictograma: null, sinServicio: false };
    const sinServicio: ResultadoDeBusqueda = { pictograma: null, sinServicio: true };
    const encontrado = (id: number): ResultadoDeBusqueda => ({ pictograma: pictogramFromId(id, term), sinServicio: false });

    const frase = limpiarFrase(term);
    const palabras = palabrasConContenido(frase);
    if (frase.length < 2 || palabras.length === 0) return sinPictograma;

    // 1. La frase tal cual.
    const enMinusculas = frase.toLowerCase();
    let exactos = await pedirPictogramas('bestsearch', enMinusculas);
    if (exactos === null) return sinServicio;
    if (exactos.length > 0) return encontrado(exactos[0]._id);

    // 2. Sin el «-se» reflexivo.
    const sinSe = enMinusculas.split(' ').map(sinReflexivo).join(' ');
    if (sinSe !== enMinusculas) {
        exactos = await pedirPictogramas('bestsearch', sinSe);
        if (exactos === null) return sinServicio;
        if (exactos.length > 0) return encontrado(exactos[0]._id);
    }

    // 3. Búsqueda amplia, puntuada.
    const amplios = await pedirPictogramas('search', frase);
    if (amplios === null) return sinServicio;
    const elegido = elegirPorPalabrasClave(amplios, frase);
    if (elegido) return encontrado(elegido._id);

    // 4. La palabra principal sola (si no es lo que ya se ha preguntado).
    const principal = sinReflexivo(palabras[palabras.length - 1]);
    const yaPreguntado = [enMinusculas, sinSe].map(sinTildes);
    if (!yaPreguntado.includes(principal)) {
        // Con sus tildes: se recupera la palabra original de la frase.
        const original = enMinusculas.split(' ').map(sinReflexivo).find(p => sinTildes(p) === principal) ?? principal;
        exactos = await pedirPictogramas('bestsearch', original);
        if (exactos === null) return sinServicio;
        if (exactos.length > 0) return encontrado(exactos[0]._id);
    }

    return sinPictograma;
}

function extractSequenceTerms(title: string): string[] {
    const normalized = title
        .replace(/[()]/g, ' ')
        .replace(/->/g, ' | ')
        .replace(/[;,/]+/g, ' | ')
        .replace(/\s+(y luego|y después|luego|después|entonces|y|e|o)\s+/gi, ' | ')
        .replace(/\s+/g, ' ')
        .trim();

    return normalized
        .split('|')
        .map(part => part.trim())
        .filter(part => part.length > 2);
}

interface PictogramTarget {
    id?: string;
    title: string;
    pictograms?: Pictogram[];
    icon?: string;
}

export interface AutoAssignOptions {
    /**
     * Término de búsqueda depurado por tarea (id → término). Buscar con el
     * título completo de un paso largo casi nunca devuelve un pictograma
     * ajustado; con la etiqueta corta, sí.
     */
    termFor?: (task: PictogramTarget) => string | undefined;
    /**
     * IDs de ARASAAC fijados de antemano (id de tarea → ids). Si hay, se usan
     * tal cual y no se busca: es la vía para que el pictograma sea exacto.
     */
    idsFor?: (task: PictogramTarget) => number[] | undefined;
}

export async function autoAssignPictogramsToTasks(tasks: PictogramTarget[], options?: AutoAssignOptions): Promise<void> {
    // Modify tasks in place or return new array?
    // Since we usually pass a state object that will be cloned, let's just process it.

    // Limit concurrency to avoid spamming API too hard if many tasks
    // For MVP, sequential or small batch is fine.

    // Si ARASAAC deja de contestar (sin red, error del servidor), no se sigue
    // preguntando por los pasos que quedan: fallarían igual y solo retrasarían
    // la creación del tablero. Esos pasos quedan sin pictograma.
    let sinServicio = false;

    for (const task of tasks) {
        if ((task.pictograms?.length ?? 0) > 0) {
            if (!task.icon) {
                task.icon = task.pictograms![0].url;
            }
            continue;
        }

        const pinned = options?.idsFor?.(task)?.filter(id => Number.isInteger(id) && id > 0) ?? [];
        if (pinned.length > 0) {
            task.pictograms = pinned.map(id => pictogramFromId(id, task.title));
            task.icon = task.pictograms[0].url;
            continue;
        }

        if (sinServicio) continue;

        const baseTerm = options?.termFor?.(task)?.trim() || task.title;
        const sequenceTerms = extractSequenceTerms(baseTerm);
        const searchTerms = sequenceTerms.length > 1 ? sequenceTerms : [baseTerm];
        const matches: Pictogram[] = [];
        const seen = new Set<number>();

        for (const term of searchTerms.slice(0, 4)) {
            const { pictograma: match, sinServicio: fallo } = await buscarEnCascada(term);
            if (fallo) {
                sinServicio = true;
                break;
            }
            if (match && !seen.has(match.id)) {
                seen.add(match.id);
                matches.push(match);
            }
        }

        if (matches.length > 0) {
            task.pictograms = matches;
            task.icon = matches[0].url;
        }
    }
}
