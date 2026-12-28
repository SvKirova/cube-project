const FACE_SIZE = 300;

const FACES = [
    { id: "U", name: "Up", color: "#e5e7eb" },
    { id: "R", name: "Right", color: "#dc2626" },
    { id: "F", name: "Front", color: "#16a34a" },
    { id: "D", name: "Down", color: "#facc15" },
    { id: "L", name: "Left", color: "#f97316" },
    { id: "B", name: "Back", color: "#2563eb" }
];

const COLOR_NAMES = {
    U: "White",
    R: "Red",
    F: "Green",
    D: "Yellow",
    L: "Orange",
    B: "Blue"
};

const API_URL = "http://127.0.0.1:8000";

const faceData = {};

FACES.forEach(function (face) {
    faceData[face.id] = {
        photo: null,
        corners: [],
        straightenedUrl: null
    };
});

let activeFaceId = "U";
let draggedCornerIndex = -1;
let correctedFaces = null;
let selectedSticker = null;
let referenceColors = {};

const facesNav = document.getElementById("faces");
const chooseButton = document.getElementById("pick");
const resetButton = document.getElementById("reset");
const fileInput = document.getElementById("file");
const emptyText = document.getElementById("empty");
const sendButton = document.getElementById("send");
const statusText = document.getElementById("status");
const hintText = document.getElementById("hint");
const stage = document.getElementById("stage");

const editorCanvas = document.getElementById("editor");
const editorCtx = editorCanvas.getContext("2d");

const resultCanvas = document.getElementById("out");
const resultCtx = resultCanvas.getContext("2d");

const correctionPanel = document.getElementById("correction-panel");
const correctionFaces = document.getElementById("correction-faces");
const colorPalette = document.getElementById("color-palette");
const solveBtn = document.getElementById("solve-btn");
const correctionStatus = document.getElementById("correction-status");

function drawFaceList() {
    facesNav.innerHTML = "";

    FACES.forEach(function (face) {
        const data = faceData[face.id];

        let statusLabel = "No photo";
        let thumbnail = "none";

        if (data.straightenedUrl) {
            statusLabel = "Done";
            thumbnail = "url(" + data.straightenedUrl + ")";
        } else if (data.photo) {
            statusLabel = data.corners.length + " of 4 corners";
        }

        const button = document.createElement("button");
        button.className = "face-btn";

        if (face.id === activeFaceId) {
            button.classList.add("is-active");
        }

        button.innerHTML =
            '<span class="h-9 w-9 shrink-0 rounded-md border-2 bg-cover bg-center" ' +
            'style="border-color:' + face.color + '; background-image:' + thumbnail + '"></span>' +
            "<span>" +
            '<span class="block font-poppins">' + face.name + "</span>" +
            '<span class="block text-xs font-poppins text-stone-500">' + statusLabel + "</span>" +
            "</span>";

        button.addEventListener("click", function () {
            selectFace(face.id);
        });

        facesNav.appendChild(button);
    });

    const allDone = FACES.every(function (face) {
        return faceData[face.id].straightenedUrl !== null;
    });

    sendButton.disabled = !allDone;
}

function selectFace(faceId) {
    activeFaceId = faceId;

    if (faceData[activeFaceId].photo) {
        sizeEditorToPhoto();
        editorCanvas.classList.remove("hidden");
        emptyText.classList.add("hidden");
        drawEditor();
    } else {
        editorCanvas.classList.add("hidden");
        emptyText.classList.remove("hidden");
    }

    updateResult(false);
    updateHint();
    drawFaceList();
}

chooseButton.addEventListener("click", function () {
    fileInput.click();
});

fileInput.addEventListener("change", function (event) {
    const file = event.target.files[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
        statusText.textContent = "Please choose an image file.";
        fileInput.value = "";
        return;
    }

    const photo = new Image();
    const imageUrl = URL.createObjectURL(file);

    photo.onload = function () {
        const face = faceData[activeFaceId];

        face.photo = photo;
        face.corners = [];
        face.straightenedUrl = null;

        correctedFaces = null;
        correctionPanel.hidden = true;

        fileInput.value = "";
        statusText.textContent = "";

        selectFace(activeFaceId);
        URL.revokeObjectURL(imageUrl);
    };

    photo.onerror = function () {
        statusText.textContent =
            "We couldn't open this photo. Please choose another image.";

        fileInput.value = "";
        URL.revokeObjectURL(imageUrl);
    };

    photo.src = imageUrl;
});

resetButton.addEventListener("click", function () {
    const face = faceData[activeFaceId];

    face.corners = [];
    face.straightenedUrl = null;

    correctedFaces = null;
    correctionPanel.hidden = true;

    selectFace(activeFaceId);
});

function sizeEditorToPhoto() {
    const photo = faceData[activeFaceId].photo;

    const width = Math.max(
        1,
        Math.min(stage.clientWidth - 2, photo.naturalWidth, 720)
    );

    editorCanvas.width = width;
    editorCanvas.height = Math.round(
        width * photo.naturalHeight / photo.naturalWidth
    );
}

function editorScale() {
    return editorCanvas.width /
        faceData[activeFaceId].photo.naturalWidth;
}

function drawEditor() {
    const face = faceData[activeFaceId];

    if (!face.photo) return;

    const scale = editorScale();

    editorCtx.drawImage(
        face.photo,
        0,
        0,
        editorCanvas.width,
        editorCanvas.height
    );

    drawCornerLines(face, scale);
    drawCornerMarkers(face, scale);
}

function drawCornerLines(face, scale) {
    if (face.corners.length <= 1) return;

    editorCtx.beginPath();

    face.corners.forEach(function (corner, i) {
        const x = corner.x * scale;
        const y = corner.y * scale;

        if (i === 0) {
            editorCtx.moveTo(x, y);
        } else {
            editorCtx.lineTo(x, y);
        }
    });

    if (face.corners.length === 4) {
        editorCtx.closePath();
    }

    editorCtx.strokeStyle = "#10b981";
    editorCtx.lineWidth = 2;
    editorCtx.stroke();
}

function drawCornerMarkers(face, scale) {
    face.corners.forEach(function (corner, i) {
        const x = corner.x * scale;
        const y = corner.y * scale;

        editorCtx.beginPath();
        editorCtx.arc(x, y, 9, 0, Math.PI * 2);

        editorCtx.fillStyle = "#ffffff";
        editorCtx.fill();

        editorCtx.strokeStyle = "#10b981";
        editorCtx.lineWidth = 3;
        editorCtx.stroke();

        editorCtx.fillStyle = "#065f46";
        editorCtx.font = "bold 11px sans-serif";
        editorCtx.textAlign = "center";
        editorCtx.textBaseline = "middle";
        editorCtx.fillText(i + 1, x, y + 0.5);
    });
}

function updateHint() {
    const face = faceData[activeFaceId];

    if (!face.photo) {
        hintText.textContent = "Choose a photo of this face to get started.";
    } else if (face.corners.length < 4) {
        hintText.textContent =
            "Click on corner " + (face.corners.length + 1) + " of 4.";
    } else {
        hintText.textContent = "You can drag the points to adjust them.";
    }
}

function refreshAfterCornerChange(saveResult) {
    drawEditor();
    updateHint();
    updateResult(saveResult);

    if (saveResult) {
        drawFaceList();
    }
}

function mousePositionInPhoto(event) {
    const box = editorCanvas.getBoundingClientRect();

    const canvasX =
        (event.clientX - box.left) * editorCanvas.width / box.width;

    const canvasY =
        (event.clientY - box.top) * editorCanvas.height / box.height;

    return {
        x: canvasX / editorScale(),
        y: canvasY / editorScale()
    };
}

editorCanvas.addEventListener("pointerdown", function (event) {
    const face = faceData[activeFaceId];

    if (!face.photo) return;

    const mouse = mousePositionInPhoto(event);
    const grabDistance = 16 / editorScale();

    draggedCornerIndex = -1;

    face.corners.forEach(function (corner, i) {
        const distance = Math.hypot(
            corner.x - mouse.x,
            corner.y - mouse.y
        );

        if (distance < grabDistance) {
            draggedCornerIndex = i;
        }
    });

    if (draggedCornerIndex === -1 && face.corners.length < 4) {
        face.corners.push(mouse);
        draggedCornerIndex = face.corners.length - 1;
    }

    if (draggedCornerIndex !== -1) {
        editorCanvas.setPointerCapture(event.pointerId);
        refreshAfterCornerChange(false);
    }
});

editorCanvas.addEventListener("pointermove", function (event) {
    if (draggedCornerIndex === -1) return;

    const photo = faceData[activeFaceId].photo;
    const mouse = mousePositionInPhoto(event);

    mouse.x = Math.max(0, Math.min(photo.naturalWidth, mouse.x));
    mouse.y = Math.max(0, Math.min(photo.naturalHeight, mouse.y));

    faceData[activeFaceId].corners[draggedCornerIndex] = mouse;

    refreshAfterCornerChange(false);
});

editorCanvas.addEventListener("pointerup", function () {
    if (draggedCornerIndex === -1) return;

    draggedCornerIndex = -1;
    refreshAfterCornerChange(true);
});

editorCanvas.addEventListener("pointercancel", function () {
    if (draggedCornerIndex === -1) return;

    draggedCornerIndex = -1;
    refreshAfterCornerChange(true);
});

window.addEventListener("resize", function () {
    if (faceData[activeFaceId].photo) {
        sizeEditorToPhoto();
        drawEditor();
    }
});

function updateResult(saveResult) {
    const face = faceData[activeFaceId];

    resultCtx.clearRect(0, 0, FACE_SIZE, FACE_SIZE);

    if (face.corners.length < 4) return;

    const straightened = straightenPhoto(
        face.photo,
        face.corners,
        FACE_SIZE
    );

    resultCtx.drawImage(straightened, 0, 0);
    drawGridLines();

    if (saveResult) {
        face.straightenedUrl = resultCanvas.toDataURL("image/png");
    }
}

function drawGridLines() {
    resultCtx.strokeStyle = "rgba(255, 255, 255, 0.9)";
    resultCtx.lineWidth = 2;

    for (let i = 1; i < 3; i++) {
        const position = (i * FACE_SIZE) / 3;

        resultCtx.beginPath();
        resultCtx.moveTo(position, 0);
        resultCtx.lineTo(position, FACE_SIZE);
        resultCtx.moveTo(0, position);
        resultCtx.lineTo(FACE_SIZE, position);
        resultCtx.stroke();
    }
}

async function readJsonResponse(response) {
    return response.json().catch(function () {
        return {};
    });
}

sendButton.addEventListener("click", async function () {
    sendButton.disabled = true;
    statusText.textContent = "Checking your cube photos...";

    try {
        const formData = new FormData();

        for (const face of FACES) {
            if (!faceData[face.id].straightenedUrl) {
                throw new Error("Missing face photo");
            }

            const blob = await (
                await fetch(faceData[face.id].straightenedUrl)
            ).blob();

            formData.append(face.id, blob, face.id + ".png");
        }

        const response = await fetch(API_URL + "/extract-colors", {
            method: "POST",
            body: formData
        });

        const data = await readJsonResponse(response);

        if (!response.ok) {
            throw new Error(data.detail || "Color extraction failed");
        }

        statusText.textContent = "Identifying sticker colors...";

        const classifyResponse = await fetch(API_URL + "/classify-colors", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(data)
        });

        const classified = await readJsonResponse(classifyResponse);

        if (!classifyResponse.ok) {
            throw new Error(classified.detail || "Color classification failed");
        }

        if (!classified.cube_faces || !data.colors) {
            throw new Error("The server returned incomplete color data");
        }

        showCorrectionPanel(classified.cube_faces, data.colors);
        statusText.textContent = "";
    } catch (error) {
        statusText.textContent =
            error instanceof TypeError
                ? "Cannot connect to the server. Please make sure your backend is running."
                : "We couldn't recognize the sticker colors. Please check your photos and try again.";
    } finally {
        sendButton.disabled = !FACES.every(function (face) {
            return faceData[face.id].straightenedUrl !== null;
        });

        drawFaceList();
    }
});

function showCorrectionPanel(cubeFaces, rawColors) {
    correctedFaces = JSON.parse(JSON.stringify(cubeFaces));
    selectedSticker = null;

    FACES.forEach(function (face) {
        const rgb = rawColors[face.id][4];

        referenceColors[face.id] =
            `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
    });

    correctionPanel.hidden = false;

    renderCorrectionFaces();
    renderColorPalette();

    correctionPanel.scrollIntoView({
        behavior: "smooth"
    });
}

function renderCorrectionFaces() {
    correctionFaces.innerHTML = "";

    FACES.forEach(function (face) {
        const faceContainer = document.createElement("div");

        faceContainer.className =
            "rounded-lg border border-stone-200 bg-rose-50 p-3 text-center sm:p-4";

        const title = document.createElement("h3");
        title.textContent = face.name;
        title.className = "mb-3 font-poppins text-yellow-950";

        const grid = document.createElement("div");

        grid.className =
            "mx-auto grid w-[110px] grid-cols-3 gap-1 rounded-lg bg-neutral-800 p-[5px] min-[701px]:w-[150px]";

        correctedFaces[face.id].forEach(function (color, index) {
            const sticker = document.createElement("button");

            sticker.className =
                "aspect-square cursor-pointer rounded border-2 border-transparent transition-all";

            sticker.type = "button";
            sticker.style.backgroundColor = referenceColors[color];

            sticker.setAttribute(
                "aria-label",
                `${face.name}, sticker ${index + 1}, ${COLOR_NAMES[color] || "Unknown"}`
            );

            if (index === 4) {
                sticker.classList.add("cursor-not-allowed");
                sticker.disabled = true;
            }

            if (
                selectedSticker &&
                selectedSticker.face === face.id &&
                selectedSticker.index === index
            ) {
                sticker.classList.add(
                    "border-neutral-900",
                    "outline-3",
                    "outline-emerald-500"
                );
            }

            sticker.addEventListener("click", function () {
                if (index === 4) return;

                selectedSticker = {
                    face: face.id,
                    index: index
                };

                correctionStatus.textContent = "";
                renderCorrectionFaces();
            });

            grid.appendChild(sticker);
        });

        faceContainer.appendChild(title);
        faceContainer.appendChild(grid);
        correctionFaces.appendChild(faceContainer);
    });

    validateColorCounts();
}

function renderColorPalette() {
    colorPalette.innerHTML = "";

    FACES.forEach(function (face) {
        const button = document.createElement("button");

        button.type = "button";
        button.className =
            "h-10 w-10 cursor-pointer rounded-full border border-stone-400 transition-transform hover:scale-110";

        button.style.backgroundColor = referenceColors[face.id];
        button.title = COLOR_NAMES[face.id];
        button.setAttribute("aria-label", COLOR_NAMES[face.id]);

        button.addEventListener("click", function () {
            if (!selectedSticker) {
                correctionStatus.textContent =
                    "Select a sticker first, then choose its correct color.";

                correctionStatus.style.color = "#dc2626";
                return;
            }

            correctedFaces[selectedSticker.face][selectedSticker.index] =
                face.id;

            selectedSticker = null;
            correctionStatus.textContent = "";

            renderCorrectionFaces();
        });

        colorPalette.appendChild(button);
    });
}

function hasValidColorCounts() {
    if (!correctedFaces) return false;

    const counts = {};

    FACES.forEach(function (face) {
        counts[face.id] = 0;
    });

    for (const face of FACES) {
        const stickers = correctedFaces[face.id];

        if (!Array.isArray(stickers) || stickers.length !== 9) {
            return false;
        }

        for (const color of stickers) {
            if (counts[color] === undefined) {
                return false;
            }

            counts[color]++;
        }
    }

    return FACES.every(function (face) {
        return counts[face.id] === 9;
    });
}

function validateColorCounts() {
    const counts = {};

    FACES.forEach(function (face) {
        counts[face.id] = 0;
    });

    if (!correctedFaces) {
        solveBtn.disabled = true;
        return;
    }

    Object.values(correctedFaces).forEach(function (stickers) {
        if (!Array.isArray(stickers)) return;

        stickers.forEach(function (color) {
            if (counts[color] !== undefined) {
                counts[color]++;
            }
        });
    });

    const invalidColors = FACES.filter(function (face) {
        return counts[face.id] !== 9;
    });

    if (invalidColors.length > 0) {
        const details = invalidColors.map(function (face) {
            return `${COLOR_NAMES[face.id]}: ${counts[face.id]} stickers`;
        });

        correctionStatus.textContent =
            "Each color must have exactly 9 stickers. Please check: " +
            details.join(", ") + ".";

        correctionStatus.style.color = "#dc2626";
        solveBtn.disabled = true;
    } else {
        correctionStatus.textContent =
            "Each color has the correct number of stickers.";

        correctionStatus.style.color = "#15803d";
        solveBtn.disabled = false;
    }
}

function showSolution(moves, cubeFaces) {
    sessionStorage.setItem(
        "cubeSolution",
        JSON.stringify({
            moves: moves,
            cube_faces: cubeFaces
        })
    );

    window.location.href = "solution.html";
}

solveBtn.addEventListener("click", async function () {
    if (!correctedFaces || !hasValidColorCounts()) {
        validateColorCounts();
        return;
    }

    solveBtn.disabled = true;
    correctionStatus.textContent = "Checking your cube configuration...";
    correctionStatus.style.color = "#422006";

    try {
        const response = await fetch(API_URL + "/solve", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                cube_faces: correctedFaces
            })
        });

        const result = await readJsonResponse(response);

        if (response.status === 400 || response.status === 422) {
            correctionStatus.textContent =
                "This cube configuration is not valid. The number of stickers is correct, but their arrangement does not represent a possible Rubik's cube. Please check your photos and make sure you selected the correct color for each sticker.";

            correctionStatus.style.color = "#dc2626";
            return;
        }

        if (!response.ok) {
            throw new Error("Server error");
        }

        if (!Array.isArray(result.moves)) {
            throw new Error("Invalid server response");
        }

        correctionStatus.style.color = "#15803d";

        if (result.moves.length === 0) {
            correctionStatus.textContent = "Your cube is already solved!";
        } else {
            showSolution(result.moves, correctedFaces);
        }
    } catch (error) {
        correctionStatus.style.color = "#dc2626";

        if (error instanceof TypeError) {
            correctionStatus.textContent =
                "Cannot connect to the server. Please make sure your backend is running.";
        } else {
            correctionStatus.textContent =
                "Something went wrong while checking your cube. Please try again.";
        }
    } finally {
        solveBtn.disabled = !hasValidColorCounts();
    }
});

selectFace("U");