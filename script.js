const APP_PASSWORD = "sauvetage2026";

let map = null;
let currentMarker = null;
let gpsMarker = null;
let ligneNavigation = null;
let positionSauvetage = null;
let dernierePlaceTrouvee = null;
let amarrages = [];

document.addEventListener("DOMContentLoaded", function () {
    const loginScreen = document.getElementById("loginScreen");
    const appScreen = document.getElementById("appScreen");
    const passwordInput = document.getElementById("passwordInput");
    const loginBtn = document.getElementById("loginBtn");
    const loginError = document.getElementById("loginError");
    const logoutBtn = document.getElementById("logoutBtn");

    const portInput = document.getElementById("portInput");
    const placeInput = document.getElementById("placeInput");
    const vitesseInput = document.getElementById("vitesseInput");

    const searchBtn = document.getElementById("searchBtn");
    const gpsBtn = document.getElementById("gpsBtn");
    const interventionBtn = document.getElementById("interventionBtn");
    const appelBtn = document.getElementById("appelBtn");

    const resultBox = document.getElementById("resultBox");

    const interventionScreen = document.getElementById("interventionScreen");
    const closeInterventionBtn = document.getElementById("closeInterventionBtn");

    const appelScreen = document.getElementById("appelScreen");
    const fermerAppelBtn = document.getElementById("fermerAppelBtn");
    const lancerDepuisAppelBtn = document.getElementById("lancerDepuisAppelBtn");

    loginBtn.addEventListener("click", function () {
        if (passwordInput.value.trim() === APP_PASSWORD) {
            loginScreen.style.display = "none";
            appScreen.style.display = "block";

            initialiserCarte();
            chargerAmarrages(resultBox, portInput);
        } else {
            loginError.textContent = "Mot de passe incorrect.";
        }
    });

    passwordInput.addEventListener("keydown", function (event) {
        if (event.key === "Enter") {
            loginBtn.click();
        }
    });

    logoutBtn.addEventListener("click", function () {
        appScreen.style.display = "none";
        loginScreen.style.display = "flex";
        passwordInput.value = "";
        loginError.textContent = "";
    });

    searchBtn.addEventListener("click", function () {
        rechercherPlace(portInput.value, placeInput.value.trim(), resultBox);
    });

    placeInput.addEventListener("input", function () {
        afficherSuggestions(placeInput.value.trim(), portInput.value);
    });

    placeInput.addEventListener("keydown", function (event) {
        if (event.key === "Enter") {
            cacherSuggestions();
            searchBtn.click();
        }
    });

    vitesseInput.addEventListener("keydown", function (event) {
        if (event.key === "Enter") {
            searchBtn.click();
        }
    });

    vitesseInput.addEventListener("change", function () {
        if (dernierePlaceTrouvee) {
            afficherInfosPlace(resultBox, dernierePlaceTrouvee, 1);
        }
    });

    portInput.addEventListener("change", function () {
        placeInput.value = "";
        cacherSuggestions();
    });

    gpsBtn.addEventListener("click", function () {
        obtenirPositionGPS(resultBox);
    });

    interventionBtn.addEventListener("click", ouvrirModeIntervention);

    closeInterventionBtn.addEventListener("click", function () {
        interventionScreen.style.display = "none";
    });

    appelBtn.addEventListener("click", function () {
        appelScreen.style.display = "flex";
    });

    fermerAppelBtn.addEventListener("click", function () {
        appelScreen.style.display = "none";
    });

    lancerDepuisAppelBtn.addEventListener("click", function () {
        appelScreen.style.display = "none";
        ouvrirModeIntervention();
    });

    document.addEventListener("click", function (event) {
        const suggestions = document.getElementById("suggestions");

        if (
            suggestions &&
            !suggestions.contains(event.target) &&
            event.target !== placeInput
        ) {
            cacherSuggestions();
        }
    });
});

function initialiserCarte() {
    if (map !== null) {
        map.invalidateSize();
        return;
    }

    map = L.map("map", {
        maxZoom: 19
    }).setView([46.25, 6.17], 12);

    const plan = L.tileLayer(
        "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
            maxZoom: 19,
            attribution: "&copy; OpenStreetMap"
        }
    );

    const satellite = L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        {
            maxZoom: 19,
            attribution: "&copy; Esri"
        }
    );

    plan.addTo(map);

    L.control.layers({
        "🗺 Plan": plan,
        "🛰 Satellite": satellite
    }).addTo(map);

    setTimeout(function () {
        map.invalidateSize();
    }, 300);
}

function chargerAmarrages(resultBox, portInput) {
    fetch("data/amarrages.json")
        .then(function (response) {
            if (!response.ok) {
                throw new Error("Fichier data/amarrages.json introuvable");
            }

            return response.json();
        })
        .then(function (data) {
            amarrages = data;
            remplirListePorts(portInput);

            resultBox.innerHTML = `
                Données chargées : <strong>${amarrages.length}</strong> place(s).<br>
                Sélectionnez un port et entrez le numéro de place.<br>
                Vous pouvez aussi rechercher uniquement par numéro de place.
            `;
        })
        .catch(function (error) {
            resultBox.innerHTML = `
                <strong>Erreur</strong><br>
                ${error.message}
            `;
        });
}

function remplirListePorts(portInput) {
    portInput.innerHTML = `
        <option value="">
            -- Tous les ports / recherche par numéro --
        </option>
    `;

    const ports = [...new Set(
        amarrages
            .map(function (item) {
                return item.port;
            })
            .filter(function (port) {
                return port && port.trim() !== "";
            })
    )];

    ports.sort(function (a, b) {
        return a.localeCompare(b);
    });

    ports.forEach(function (port) {
        const option = document.createElement("option");
        option.value = port;
        option.textContent = port;
        portInput.appendChild(option);
    });
}

function choisirPortFavori(port) {
    const portInput = document.getElementById("portInput");
    const placeInput = document.getElementById("placeInput");

    if (!portInput || !placeInput) {
        return;
    }

    portInput.value = port;
    placeInput.value = "";
    placeInput.focus();

    cacherSuggestions();
}

function rechercherPlace(port, place, resultBox) {
    if (place === "") {
        resultBox.innerHTML = `
            <strong>Information manquante</strong><br>
            Veuillez saisir au minimum le numéro de place.
        `;
        return;
    }

    if (amarrages.length === 0) {
        resultBox.innerHTML = `
            <strong>Données non chargées</strong><br>
            Le fichier amarrages.json n’est pas encore chargé.
        `;
        return;
    }

    const portRecherche = normaliserTexte(port);
    const placeRecherche = normaliserTexte(place);

    let resultats = [];

    if (portRecherche === "") {
        resultats = amarrages.filter(function (item) {
            return normaliserTexte(item.place) === placeRecherche;
        });
    } else {
        resultats = amarrages.filter(function (item) {
            return (
                normaliserTexte(item.port) === portRecherche &&
                normaliserTexte(item.place) === placeRecherche
            );
        });
    }

    if (resultats.length === 0) {
        resultBox.innerHTML = `
            <strong>Aucun résultat</strong><br>
            Place : <strong>${place}</strong>
            ${port ? `<br>Port : <strong>${port}</strong>` : ""}
        `;
        return;
    }

    if (resultats.length === 1) {
        afficherResultat(resultats[0], resultats.length, resultBox);
        return;
    }

    afficherListeResultats(resultats, resultBox);
}

function afficherListeResultats(resultats, resultBox) {
    let html = `
        <strong>${resultats.length} résultats trouvés</strong><br>
        Sélectionnez la bonne place :<br><br>
    `;

    resultats.forEach(function (place, index) {
        html += `
            <button class="result-choice" onclick="choisirResultat(${index})">
                ${place.port} — Place ${place.place}
            </button>
        `;
    });

    resultBox.innerHTML = html;
    window.resultatsRecherche = resultats;
}

function choisirResultat(index) {
    const place = window.resultatsRecherche[index];
    const resultBox = document.getElementById("resultBox");

    afficherResultat(place, window.resultatsRecherche.length, resultBox);
}

function afficherSuggestions(valeur, port) {
    const suggestions = document.getElementById("suggestions");

    if (!suggestions) {
        return;
    }

    if (valeur.length < 2 || amarrages.length === 0) {
        cacherSuggestions();
        return;
    }

    let resultats = amarrages;

    if (port !== "") {
        resultats = resultats.filter(function (item) {
            return item.port === port;
        });
    }

    resultats = resultats
        .filter(function (item) {
            return normaliserTexte(item.place).startsWith(normaliserTexte(valeur));
        })
        .slice(0, 15);

    if (resultats.length === 0) {
        cacherSuggestions();
        return;
    }

    let html = "";

    resultats.forEach(function (item) {
        html += `
            <div
                class="suggestion-item"
                onclick="selectionnerSuggestion('${item.place}')"
            >
                <strong>${item.place}</strong> — ${item.port}
            </div>
        `;
    });

    suggestions.innerHTML = html;
    suggestions.style.display = "block";
}

function selectionnerSuggestion(place) {
    const placeInput = document.getElementById("placeInput");

    placeInput.value = place;
    cacherSuggestions();
}

function cacherSuggestions() {
    const suggestions = document.getElementById("suggestions");

    if (suggestions) {
        suggestions.style.display = "none";
    }
}

function afficherResultat(place, nombreResultats, resultBox) {
    dernierePlaceTrouvee = place;
    cacherSuggestions();

    if (currentMarker) {
        map.removeLayer(currentMarker);
    }

    if (ligneNavigation) {
        map.removeLayer(ligneNavigation);
        ligneNavigation = null;
    }

    const radarIcon = L.divIcon({
        className: "",
        html: '<div class="radar-marker"></div>',
        iconSize: [26, 26],
        iconAnchor: [13, 13]
    });

    const marqueur = L.marker([place.latitude, place.longitude], {
        icon: radarIcon
    });

    const cercle = L.circle([place.latitude, place.longitude], {
        radius: 12,
        color: "#dc2626",
        fillColor: "#dc2626",
        fillOpacity: 0.15,
        weight: 2
    });

    currentMarker = L.layerGroup([cercle, marqueur]).addTo(map);

    marqueur.bindPopup(`
        <strong>Place ${place.place}</strong><br>
        Port : ${place.port}<br>
        Estacade : ${place.estacade || "Non renseignée"}<br>
        Nature : ${place.nature || "Non renseignée"}<br>
        Longueur : ${formatMetres(place.longueur_cm)}<br>
        Largeur : ${formatMetres(place.largeur_cm)}<br>
        Tirant d'eau : ${formatMetres(place.tirant_eau_cm)}
    `).openPopup();

    map.setView([place.latitude, place.longitude], 19);

    afficherInfosPlace(resultBox, place, nombreResultats);

    if (positionSauvetage) {
        tracerNavigation(resultBox);
    }
}

function obtenirPositionGPS(resultBox) {
    if (!navigator.geolocation) {
        alert("GPS non disponible sur cet appareil.");
        return;
    }

    navigator.geolocation.getCurrentPosition(
        function (position) {
            positionSauvetage = {
                latitude: position.coords.latitude,
                longitude: position.coords.longitude
            };

            if (gpsMarker) {
                map.removeLayer(gpsMarker);
            }

            gpsMarker = L.circleMarker(
                [positionSauvetage.latitude, positionSauvetage.longitude],
                {
                    radius: 10,
                    color: "#ffffff",
                    fillColor: "#0066ff",
                    fillOpacity: 1,
                    weight: 3
                }
            )
                .addTo(map)
                .bindPopup("📍 Position du bateau de sauvetage")
                .openPopup();

            if (dernierePlaceTrouvee) {
                tracerNavigation(resultBox);
            } else {
                map.setView(
                    [positionSauvetage.latitude, positionSauvetage.longitude],
                    15
                );

                resultBox.innerHTML += `
                    <br><br>
                    <strong>📍 Position GPS enregistrée.</strong>
                `;
            }
        },
        function () {
            alert("Impossible d'obtenir la position GPS.");
        },
        {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 0
        }
    );
}

function tracerNavigation(resultBox) {
    if (!positionSauvetage || !dernierePlaceTrouvee) {
        return;
    }

    if (ligneNavigation) {
        map.removeLayer(ligneNavigation);
    }

    const depart = [
        positionSauvetage.latitude,
        positionSauvetage.longitude
    ];

    const arrivee = [
        dernierePlaceTrouvee.latitude,
        dernierePlaceTrouvee.longitude
    ];

    ligneNavigation = L.polyline([depart, arrivee], {
        color: "#0066ff",
        weight: 4,
        dashArray: "8, 8"
    }).addTo(map);

    map.fitBounds(L.latLngBounds([depart, arrivee]), {
        padding: [40, 40],
        maxZoom: 16
    });

    afficherInfosPlace(resultBox, dernierePlaceTrouvee, 1);
}

function afficherInfosPlace(resultBox, place, nombreResultats) {
    let navigationHtml = "";

    if (positionSauvetage) {
        const distanceKm = calculDistanceKm(
            positionSauvetage.latitude,
            positionSauvetage.longitude,
            place.latitude,
            place.longitude
        );

        const distanceNm = distanceKm / 1.852;

        const vitesseKmh = recupererVitesseKmh();
        const etaReel = vitesseKmh > 0
            ? Math.round((distanceKm / vitesseKmh) * 60)
            : "-";

        const cap = calculCap(
            positionSauvetage.latitude,
            positionSauvetage.longitude,
            place.latitude,
            place.longitude
        );

        navigationHtml = `
            <br>
            <strong>📍 Depuis la position actuelle :</strong><br>
            Distance : <strong>${distanceKm.toFixed(2)} km</strong><br>
            Distance nautique : <strong>${distanceNm.toFixed(2)} NM</strong><br>
            Cap approximatif : <strong>${cap}°</strong><br>
            Vitesse : <strong>${vitesseKmh} km/h</strong><br>
            ETA réel : <strong>${etaReel} min</strong><br>
        `;
    }

    resultBox.innerHTML = `
        <strong>🚤 Place trouvée</strong><br><br>

        <strong>Port :</strong> ${place.port}<br>
        <strong>Place :</strong> ${place.place}<br>
        <strong>Estacade :</strong> ${place.estacade || "Non renseignée"}<br>
        <strong>Nature :</strong> ${place.nature || "Non renseignée"}<br><br>

        <strong>Longueur :</strong> ${formatMetres(place.longueur_cm)}<br>
        <strong>Largeur :</strong> ${formatMetres(place.largeur_cm)}<br>
        <strong>Tirant d'eau :</strong> ${formatMetres(place.tirant_eau_cm)}<br><br>

        <strong>Latitude :</strong> ${place.latitude}<br>
        <strong>Longitude :</strong> ${place.longitude}<br>
        <strong>Résultat(s) :</strong> ${nombreResultats}

        ${navigationHtml}
    `;
}

function ouvrirModeIntervention() {
    if (!dernierePlaceTrouvee) {
        alert("Aucune place sélectionnée.");
        return;
    }

    const interventionScreen = document.getElementById("interventionScreen");
    const interventionContent = document.getElementById("interventionContent");

    let distanceKm = 0;
    let distanceNm = 0;
    let cap = null;
    let gpsDisponible = false;

    if (positionSauvetage) {
        gpsDisponible = true;

        distanceKm = calculDistanceKm(
            positionSauvetage.latitude,
            positionSauvetage.longitude,
            dernierePlaceTrouvee.latitude,
            dernierePlaceTrouvee.longitude
        );

        distanceNm = distanceKm / 1.852;

        cap = calculCap(
            positionSauvetage.latitude,
            positionSauvetage.longitude,
            dernierePlaceTrouvee.latitude,
            dernierePlaceTrouvee.longitude
        );
    }

    const vitesseKmh = recupererVitesseKmh();

    const etaReel = distanceKm > 0 && vitesseKmh > 0
        ? Math.round((distanceKm / vitesseKmh) * 60)
        : "-";

    const temps20 = distanceNm > 0 ? Math.round((distanceNm / 20) * 60) : "-";
    const temps30 = distanceNm > 0 ? Math.round((distanceNm / 30) * 60) : "-";
    const temps40 = distanceNm > 0 ? Math.round((distanceNm / 40) * 60) : "-";

    let blocNavigation = "";

    if (gpsDisponible) {
        blocNavigation = `
            <div class="compass-box">
                <div class="compass-label compass-n">N</div>
                <div class="compass-label compass-e">E</div>
                <div class="compass-label compass-s">S</div>
                <div class="compass-label compass-w">W</div>

                <div
                    class="compass-arrow"
                    style="transform: translate(-50%, -100%) rotate(${cap}deg);"
                ></div>

                <div class="compass-center"></div>
            </div>

            <div class="info">🧭 Cap : ${cap}°</div>
            <div class="info">📏 ${distanceNm.toFixed(2)} NM</div>
            <div class="info">${distanceKm.toFixed(2)} km</div>
        `;
    } else {
        blocNavigation = `
            <div class="info gps-warning">
                📍 Position GPS non enregistrée<br>
                Cliquez sur “Ma position” avant l’intervention.
            </div>
        `;
    }

    interventionContent.innerHTML = `
        <div class="intervention-layout">

            <div class="intervention-card intervention-main">
                <div class="big">${dernierePlaceTrouvee.port}</div>
                <div class="big">PLACE ${dernierePlaceTrouvee.place}</div>
                <div class="info">⚓ ${dernierePlaceTrouvee.estacade || "Non renseignée"}</div>

                <br>

                <div class="info important-eta">
                    🚤 ${vitesseKmh} km/h : ${etaReel} min
                </div>

                <div class="info">⏱ 20 nd : ${temps20} min</div>
                <div class="info">⏱ 30 nd : ${temps30} min</div>
                <div class="info">⏱ 40 nd : ${temps40} min</div>

                <br>

                <div class="info">
                    🛥 ${formatMetres(dernierePlaceTrouvee.longueur_cm)}
                    ×
                    ${formatMetres(dernierePlaceTrouvee.largeur_cm)}
                </div>
            </div>

            <div class="intervention-card intervention-nav">
                ${blocNavigation}
            </div>

        </div>
    `;

    interventionScreen.style.display = "flex";
}

function recupererVitesseKmh() {
    const vitesseInput = document.getElementById("vitesseInput");

    if (!vitesseInput) {
        return 50;
    }

    const vitesse = parseFloat(vitesseInput.value);

    if (isNaN(vitesse) || vitesse <= 0) {
        return 50;
    }

    return vitesse;
}

function calculDistanceKm(lat1, lon1, lat2, lon2) {
    const R = 6371;

    const dLat = degToRad(lat2 - lat1);
    const dLon = degToRad(lon2 - lon1);

    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(degToRad(lat1)) *
        Math.cos(degToRad(lat2)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
}

function calculCap(lat1, lon1, lat2, lon2) {
    const y =
        Math.sin(degToRad(lon2 - lon1)) *
        Math.cos(degToRad(lat2));

    const x =
        Math.cos(degToRad(lat1)) *
        Math.sin(degToRad(lat2)) -
        Math.sin(degToRad(lat1)) *
        Math.cos(degToRad(lat2)) *
        Math.cos(degToRad(lon2 - lon1));

    let cap = radToDeg(Math.atan2(y, x));
    cap = (cap + 360) % 360;

    return Math.round(cap);
}

function normaliserTexte(texte) {
    return String(texte)
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replaceAll("-", "")
        .replaceAll(" ", "")
        .trim();
}

function formatMetres(valeurCm) {
    if (!valeurCm && valeurCm !== 0) {
        return "Non renseigné";
    }

    return (valeurCm / 100).toFixed(2) + " m";
}

function degToRad(deg) {
    return deg * Math.PI / 180;
}

function radToDeg(rad) {
    return rad * 180 / Math.PI;
}