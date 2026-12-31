// Respuestas reales de api.arasaac.org (v1/pictograms/es/…), grabadas el 31-12-2026
// y recortadas a los campos que usa la app (`_id` y `keywords`). En las búsquedas
// amplias se conservan los primeros resultados y el que acaba elegido.
// Una lista vacía corresponde a un 404 de `bestsearch` (no hay coincidencia exacta).
// Pictogramas de ARASAAC (Gobierno de Aragón, autor Sergio Palao), licencia CC BY-NC-SA.

export interface RespuestaGrabada {
    _id: number;
    keywords: { keyword: string; plural?: string }[];
}

export const RESPUESTAS_ARASAAC: Record<string, RespuestaGrabada[]> = {
    "bestsearch/colgar la mochila": [
        {
            "_id": 37896,
            "keywords": [
                {
                    "keyword": "colgar"
                },
                {
                    "keyword": "colgar la mochila"
                }
            ]
        }
    ],
    "bestsearch/lavarse las manos": [],
    "bestsearch/lavar las manos": [
        {
            "_id": 8975,
            "keywords": [
                {
                    "keyword": "lavar las manos"
                },
                {
                    "keyword": "lavado de manos"
                }
            ]
        }
    ],
    "bestsearch/beber agua": [],
    "search/Beber agua": [
        {
            "_id": 32172,
            "keywords": [
                {
                    "keyword": "prohibido beber durante el embarazo"
                }
            ]
        },
        {
            "_id": 37528,
            "keywords": [
                {
                    "keyword": "beber del biberón"
                }
            ]
        },
        {
            "_id": 2276,
            "keywords": [
                {
                    "keyword": "beber"
                },
                {
                    "keyword": "tomar"
                }
            ]
        },
        {
            "_id": 29177,
            "keywords": [
                {
                    "keyword": "prohibido beber"
                },
                {
                    "keyword": "prohibido tomar"
                }
            ]
        },
        {
            "_id": 32464,
            "keywords": [
                {
                    "keyword": "agua",
                    "plural": "aguas"
                }
            ]
        }
    ],
    "bestsearch/pegar con pegamento": [],
    "search/Pegar con pegamento": [
        {
            "_id": 9000,
            "keywords": [
                {
                    "keyword": "golpear"
                },
                {
                    "keyword": "puñetazo",
                    "plural": "puñetazos"
                },
                {
                    "keyword": "pegar un puñetazo"
                },
                {
                    "keyword": "agredir"
                },
                {
                    "keyword": "dar un puñetazo"
                }
            ]
        },
        {
            "_id": 15463,
            "keywords": [
                {
                    "keyword": "pegar una patada"
                },
                {
                    "keyword": "patada",
                    "plural": "patadas"
                }
            ]
        },
        {
            "_id": 24749,
            "keywords": [
                {
                    "keyword": "pegar"
                },
                {
                    "keyword": "maltratar"
                }
            ]
        },
        {
            "_id": 24757,
            "keywords": [
                {
                    "keyword": "pegar"
                }
            ]
        },
        {
            "_id": 37499,
            "keywords": [
                {
                    "keyword": "adhesivo",
                    "plural": "adhesivos"
                },
                {
                    "keyword": "pegamento",
                    "plural": "pegamentos"
                }
            ]
        }
    ],
    "bestsearch/escribir la fecha": [],
    "search/Escribir la fecha": [
        {
            "_id": 10275,
            "keywords": [
                {
                    "keyword": "fecha de nacimiento",
                    "plural": "fechas de nacimiento"
                }
            ]
        },
        {
            "_id": 15503,
            "keywords": [
                {
                    "keyword": "caducidad",
                    "plural": "caducidades"
                },
                {
                    "keyword": "fecha de caducidad",
                    "plural": "fechas de caducidad"
                }
            ]
        },
        {
            "_id": 34799,
            "keywords": [
                {
                    "keyword": "fecha"
                }
            ]
        },
        {
            "_id": 34803,
            "keywords": [
                {
                    "keyword": "fecha"
                }
            ]
        },
        {
            "_id": 21851,
            "keywords": [
                {
                    "keyword": "escribir"
                },
                {
                    "keyword": "teclear"
                }
            ]
        },
        {
            "_id": 8107,
            "keywords": [
                {
                    "keyword": "escribir"
                },
                {
                    "keyword": "escritura",
                    "plural": "escrituras"
                }
            ]
        },
        {
            "_id": 37407,
            "keywords": [
                {
                    "keyword": "escribir el nombre"
                }
            ]
        },
        {
            "_id": 27411,
            "keywords": [
                {
                    "keyword": "poner la fecha"
                },
                {
                    "keyword": "escribir una fecha"
                }
            ]
        },
        {
            "_id": 37406,
            "keywords": [
                {
                    "keyword": "escribir el título"
                }
            ]
        },
        {
            "_id": 2380,
            "keywords": [
                {
                    "keyword": "escribir"
                },
                {
                    "keyword": "escritura",
                    "plural": "escrituras"
                }
            ]
        }
    ],
    "bestsearch/atarse los cordones": [],
    "bestsearch/atar los cordones": [],
    "search/Atarse los cordones": [
        {
            "_id": 17026,
            "keywords": [
                {
                    "keyword": "atarse las zapatillas"
                },
                {
                    "keyword": "atarse los zapatos"
                },
                {
                    "keyword": "hacer una lazada"
                },
                {
                    "keyword": "atar las zapatillas"
                },
                {
                    "keyword": "atar los zapatos"
                }
            ]
        }
    ],
    "bestsearch/cordones": [
        {
            "_id": 15363,
            "keywords": [
                {
                    "keyword": "cordón",
                    "plural": "cordones"
                }
            ]
        }
    ],
    "bestsearch/ir al baño": [],
    "search/Ir al baño": [
        {
            "_id": 27541,
            "keywords": [
                {
                    "keyword": "quedarse solo"
                },
                {
                    "keyword": "quedarse solo en el baño"
                }
            ]
        },
        {
            "_id": 38113,
            "keywords": [
                {
                    "keyword": "tienda de muebles de baño",
                    "plural": "tiendas de muebles de baño"
                }
            ]
        },
        {
            "_id": 32196,
            "keywords": [
                {
                    "keyword": "prohibido ir al baño"
                }
            ]
        },
        {
            "_id": 28213,
            "keywords": [
                {
                    "keyword": "baños"
                },
                {
                    "keyword": "cuartos de aseo"
                },
                {
                    "keyword": "cuartos de baño"
                }
            ]
        },
        {
            "_id": 27557,
            "keywords": [
                {
                    "keyword": "cuarto de baño",
                    "plural": "cuartos de baño"
                },
                {
                    "keyword": "baño",
                    "plural": "baños"
                }
            ]
        }
    ]
};
