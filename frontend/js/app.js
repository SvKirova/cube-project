const FACE_SIZE = 300;
const FACES = [
    { id: "U", name: "Up", color: "#e5e7eb" },
    { id: "R", name: "Right", color: "#dc2626" },
    { id: "F", name: "Front", color: "#16a34a" },
    { id: "D", name: "Down", color: "#facc15" },
    { id: "L", name: "Left", color: "#f97316" },
    { id: "B", name: "Back", color: "#2563eb" },
];

const faceData = {};

FACES.forEach(
    function (face) {
        faceData[face.id] = { photo: null, corners: [], straightenedUrl: null };
    });

let activeFaceId = "U";
let draggedCornerIndex = -1;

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

    const allDone = FACES.every(
        function (face) {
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

    const photo = new Image();
    photo.onload = function () {
        const face = faceData[activeFaceId];
        face.photo = photo;
        face.corners = [];
        face.straightenedUrl = null;
        fileInput.value = "";
        selectFace(activeFaceId);
    };
    photo.src = URL.createObjectURL(file);
});

resetButton.addEventListener("click", function () {
    const face = faceData[activeFaceId];
    face.corners = [];
    face.straightenedUrl = null;
    selectFace(activeFaceId);
});

function sizeEditorToPhoto() {
    const photo = faceData[activeFaceId].photo;
    const width = Math.min(stage.clientWidth - 2, photo.naturalWidth, 720);
    editorCanvas.width = width;
    editorCanvas.height = Math.round(width * photo.naturalHeight / photo.naturalWidth);
}

function editorScale() {
    return editorCanvas.width / faceData[activeFaceId].photo.naturalWidth;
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
        hintText.textContent = "Click on corner " + (face.corners.length + 1) + " of 4.";
    } else {
        hintText.textContent = "You can drag the points to adjust them.";
    }
}

function refreshAfterCornerChange(saveResult) {
    drawEditor();
    updateHint();
    updateResult(saveResult);
    if (saveResult) drawFaceList();
}

function mousePositionInPhoto(event) {
    const box = editorCanvas.getBoundingClientRect();
    const canvasX = (event.clientX - box.left) * editorCanvas.width / box.width;
    const canvasY = (event.clientY - box.top) * editorCanvas.height / box.height;
    return { x: canvasX / editorScale(), y: canvasY / editorScale() };
}

editorCanvas.addEventListener("pointerdown", function (event) {
    const face = faceData[activeFaceId];
    const mouse = mousePositionInPhoto(event);
    const grabDistance = 16 / editorScale();

    draggedCornerIndex = -1;
    face.corners.forEach(function (corner, i) {
        const distance = Math.hypot(corner.x - mouse.x, corner.y - mouse.y);
        if (distance < grabDistance) draggedCornerIndex = i;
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

    const straightened = straightenPhoto(face.photo, face.corners, FACE_SIZE);
    resultCtx.drawImage(straightened, 0, 0);
    drawGridLines();

    if (saveResult) {
        face.straightenedUrl = straightened.toDataURL("image/png");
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

const API_URL = "http://127.0.0.1:8000";

sendButton.addEventListener("click", async function () {
    sendButton.disabled = true;
    statusText.textContent = "Extracting colors...";

    try {
        const formData = new FormData();
        for (const face of FACES) {

            const blob = await (
                await fetch(faceData[face.id].straightenedUrl)
            ).blob();

            formData.append(face.id, blob, face.id + ".png");
        }

        const response = await fetch(
            API_URL + "/extract-colors",
            {
                method: "POST",
                body: formData
            }
        );

        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.detail || "Color extraction failed");
        }

    statusText.textContent = "Classifying colors...";

const classifyResponse = await fetch(
    API_URL + "/classify-colors",
    {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(data)
    }
);

const classified = await classifyResponse.json();

if (!classifyResponse.ok) {
    throw new Error(
        classified.detail || "Color classification failed"
    );
}

showCorrectionPanel(classified.cube_faces, data.colors);

statusText.textContent = "Please review the detected colors.";
    } catch (error) {
        statusText.textContent = error.message;
    } finally {
        sendButton.disabled = false;
    }
});

function showSolution(moves) {
    if (moves.length === 0) {
        statusText.textContent = "The cube is already solved!";
        return;
    }
    statusText.textContent =
        "Solution (" + moves.length + " moves): " +
        moves.join(" ");
}

const correctionPanel = document.getElementById("correction-panel");
const correctionFaces = document.getElementById("correction-faces");
const colorPalette = document.getElementById("color-palette");
const solveBtn = document.getElementById("solve-btn");
const correctionStatus = document.getElementById("correction-status");

let correctedFaces = null;
let selectedSticker = null;
let referenceColors = {};

function showCorrectionPanel(cubeFaces, rawColors) {

    correctedFaces = JSON.parse(JSON.stringify(cubeFaces));
    selectedSticker = null;

    FACES.forEach(face => {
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

    FACES.forEach(face => {

        const faceContainer = document.createElement("div");
        faceContainer.className = "cube-face";

        const title = document.createElement("h3");
        title.textContent = face.name;

        const grid = document.createElement("div");
        grid.className = "sticker-grid";

        correctedFaces[face.id].forEach((color, index) => {

            const sticker = document.createElement("button");

            sticker.className = "sticker";
            sticker.type = "button";
            sticker.style.backgroundColor = referenceColors[color];

            sticker.setAttribute(
                "aria-label",
                `${face.name}, sticker ${index + 1}, color ${color}`
            );

            if (index === 4) {
                sticker.classList.add("center");
                sticker.disabled = true;
            }

            if (
                selectedSticker &&
                selectedSticker.face === face.id &&
                selectedSticker.index === index
            ) {
                sticker.classList.add("selected");
            }

            sticker.addEventListener("click", function () {

                selectedSticker = {
                    face: face.id,
                    index: index
                };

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

    FACES.forEach(face => {

        const button = document.createElement("button");

        button.type = "button";
        button.className = "palette-color";
        button.style.backgroundColor = referenceColors[face.id];
        button.title = face.name;
        button.setAttribute("aria-label", face.name);

        button.addEventListener("click", function () {

            if (!selectedSticker) {
                correctionStatus.textContent =
                    "Please select a sticker first.";

                return;
            }

            correctedFaces[selectedSticker.face]
                          [selectedSticker.index] = face.id;

            selectedSticker = null;

            renderCorrectionFaces();
        });

        colorPalette.appendChild(button);
    });
}

function validateColorCounts() {

    const counts = {};

    FACES.forEach(face => {
        counts[face.id] = 0;
    });

    Object.values(correctedFaces).forEach(stickers => {

        stickers.forEach(color => {
            counts[color]++;
        });
    });

    const invalidColors = FACES.filter(
        face => counts[face.id] !== 9
    );

    if (invalidColors.length > 0) {

        correctionStatus.textContent =
            invalidColors.map(face =>
                `${face.name}: ${counts[face.id]}/9`
            ).join(" | ");

        correctionStatus.style.color = "#dc2626";

        solveBtn.disabled = true;

    } else {

        correctionStatus.textContent =
            "All color counts are correct.";

        correctionStatus.style.color = "#15803d";

        solveBtn.disabled = false;
    }
}
solveBtn.addEventListener("click", async function () {

    if (!correctedFaces || solveBtn.disabled) {
        return;
    }

    solveBtn.disabled = true;

    correctionStatus.textContent = "Solving the cube...";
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

        const result = await response.json();

        if (!response.ok) {
            throw new Error(
                result.detail || "Could not solve the cube"
            );
        }

        correctionStatus.style.color = "#15803d";

        if (result.moves.length === 0) {

            correctionStatus.textContent =
                "The cube is already solved!";

        } else {

            correctionStatus.textContent =
                "Solution (" + result.moves.length + " moves): " +
                result.moves.join(" ");
        }

    } catch (error) {

        correctionStatus.style.color = "#dc2626";
        correctionStatus.textContent = error.message;

    } finally {

        solveBtn.disabled = false;
    }
});

selectFace("U");