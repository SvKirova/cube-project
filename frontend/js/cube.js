
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const container = document.getElementById("cube-container");

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xffffff);

const camera = new THREE.PerspectiveCamera(
    45,
    container.clientWidth / container.clientHeight,
    0.1,
    100
);

camera.position.set(6, 5, 7);

const renderer = new THREE.WebGLRenderer({
    antialias: true
});

renderer.setSize(
    container.clientWidth,
    container.clientHeight
);

renderer.setPixelRatio(
    Math.min(window.devicePixelRatio, 2)
);

container.appendChild(renderer.domElement);

const controls = new OrbitControls(
    camera,
    renderer.domElement
);

controls.enableDamping = true;
controls.enablePan = false;
controls.minDistance = 5;
controls.maxDistance = 20;

const ambientLight = new THREE.AmbientLight(
    0xffffff,
    1.5
);

scene.add(ambientLight);

const directionalLight = new THREE.DirectionalLight(
    0xffffff,
    2
);

directionalLight.position.set(5, 10, 7);
scene.add(directionalLight);

const COLORS = {
    U: 0xffffff,
    D: 0xffd500,
    R: 0xe00000,
    L: 0xff8000,
    F: 0x009b48,
    B: 0x0045ad
};

const savedSolution = JSON.parse(
    sessionStorage.getItem("cubeSolution") || "null"
);

const initialFaces = savedSolution?.cube_faces || {
    U: Array(9).fill("U"),
    R: Array(9).fill("R"),
    F: Array(9).fill("F"),
    D: Array(9).fill("D"),
    L: Array(9).fill("L"),
    B: Array(9).fill("B")
};

const cubeGroup = new THREE.Group();

scene.add(cubeGroup);

const cubies = [];

function addSticker(cubie, color, position, rotation) {
    const geometry = new THREE.PlaneGeometry(0.83, 0.83);

    const material = new THREE.MeshStandardMaterial({
        color: color,
        roughness: 0.5
    });

    const sticker = new THREE.Mesh(geometry, material);

    sticker.position.set(...position);
    sticker.rotation.set(...rotation);

    cubie.add(sticker);
}

function getStickerColor(face, x, y, z) {
    let row;
    let col;

    switch (face) {
        case "U":
            row = z + 1;
            col = x + 1;
            break;

        case "D":
            row = 1 - z;
            col = x + 1;
            break;

        case "F":
            row = 1 - y;
            col = x + 1;
            break;

        case "B":
            row = 1 - y;
            col = 1 - x;
            break;

        case "R":
            row = 1 - y;
            col = 1 - z;
            break;

        case "L":
            row = 1 - y;
            col = z + 1;
            break;
    }

    const index = row * 3 + col;
    const stickerColor = initialFaces[face][index];

    return COLORS[stickerColor];
}

function createCubie(x, y, z) {
    const cubie = new THREE.Group();

    const geometry = new THREE.BoxGeometry(0.96, 0.96, 0.96);

    const material = new THREE.MeshStandardMaterial({
        color: 0x151515,
        roughness: 0.7
    });

    const body = new THREE.Mesh(geometry, material);

    cubie.add(body);

    const offset = 0.481;

    if (x === 1) {
        addSticker(
            cubie,
            getStickerColor("R", x, y, z),
            [offset, 0, 0],
            [0, Math.PI / 2, 0]
        );
    }

    if (x === -1) {
        addSticker(
            cubie,
            getStickerColor("L", x, y, z),
            [-offset, 0, 0],
            [0, -Math.PI / 2, 0]
        );
    }

    if (y === 1) {
        addSticker(
            cubie,
            getStickerColor("U", x, y, z),
            [0, offset, 0],
            [-Math.PI / 2, 0, 0]
        );
    }

    if (y === -1) {
        addSticker(
            cubie,
            getStickerColor("D", x, y, z),
            [0, -offset, 0],
            [Math.PI / 2, 0, 0]
        );
    }

    if (z === 1) {
        addSticker(
            cubie,
            getStickerColor("F", x, y, z),
            [0, 0, offset],
            [0, 0, 0]
        );
    }

    if (z === -1) {
        addSticker(
            cubie,
            getStickerColor("B", x, y, z),
            [0, 0, -offset],
            [0, Math.PI, 0]
        );
    }

    cubie.position.set(x, y, z);

    cubeGroup.add(cubie);
    cubies.push(cubie);
}

for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
            createCubie(x, y, z);
        }
    }
}

function animate() {
    requestAnimationFrame(animate);

    controls.update();
    renderer.render(scene, camera);
}

animate();

window.addEventListener("resize", function () {
    camera.aspect = container.clientWidth / container.clientHeight;

    camera.updateProjectionMatrix();

    renderer.setSize(
        container.clientWidth,
        container.clientHeight
    );
});

const MOVE_CONFIG = {
    R: { axis: "x", layer: 1, direction: -1 },
    L: { axis: "x", layer: -1, direction: 1 },
    U: { axis: "y", layer: 1, direction: -1 },
    D: { axis: "y", layer: -1, direction: 1 },
    F: { axis: "z", layer: 1, direction: -1 },
    B: { axis: "z", layer: -1, direction: 1 }
};

const speedControl = document.getElementById("speed-control");
const speedValue = document.getElementById("speed-value");

const SPEEDS = {
    1: { duration: 2500, label: "Very slow" },
    2: { duration: 1600, label: "Slow" },
    3: { duration: 1000, label: "Normal" },
    4: { duration: 500, label: "Fast" },
    5: { duration: 200, label: "Very fast" }
};

speedControl.addEventListener("input", function () {
    speedValue.textContent = SPEEDS[speedControl.value].label;
});

let isAnimating = false;

async function executeMove(move, duration) {
    if (isAnimating) return false;

    if (!/^[URFDLB](2|')?$/.test(move)) {
        throw new Error("Invalid move: " + move);
    }

    if (duration === undefined) {
        duration = SPEEDS[speedControl.value].duration;
    }

    const config = MOVE_CONFIG[move[0]];

    const { axis, layer, direction } = config;

    let angle = direction * Math.PI / 2;

    if (move.endsWith("'")) {
        angle *= -1;
    }

    if (move.endsWith("2")) {
        angle *= 2;
    }

    isAnimating = true;

    const selectedCubies = cubies.filter(cubie =>
        Math.round(cubie.position[axis]) === layer
    );

    const pivot = new THREE.Group();

    cubeGroup.add(pivot);

    selectedCubies.forEach(cubie => {
        pivot.attach(cubie);
    });

    await animateRotation(
        pivot,
        axis,
        angle,
        duration
    );

    selectedCubies.forEach(cubie => {
        cubeGroup.attach(cubie);

        cubie.position.set(
            Math.round(cubie.position.x),
            Math.round(cubie.position.y),
            Math.round(cubie.position.z)
        );

        const matrix = new THREE.Matrix4();

        matrix.makeRotationFromQuaternion(cubie.quaternion);

        matrix.elements = matrix.elements.map(
            value => Math.round(value)
        );

        cubie.quaternion.setFromRotationMatrix(matrix);
        cubie.quaternion.normalize();
    });

    cubeGroup.remove(pivot);

    isAnimating = false;

    return true;
}

function animateRotation(pivot, axis, angle, duration) {
    if (duration <= 0) {
        pivot.rotation[axis] = angle;
        return Promise.resolve();
    }

    return new Promise(resolve => {
        const startTime = performance.now();

        function update(currentTime) {
            const elapsed = currentTime - startTime;

            const progress = Math.min(
                elapsed / duration,
                1
            );

            const eased = progress * progress * (3 - 2 * progress);

            pivot.rotation[axis] = angle * eased;

            if (progress < 1) {
                requestAnimationFrame(update);
            } else {
                pivot.rotation[axis] = angle;
                resolve();
            }
        }

        requestAnimationFrame(update);
    });
}

const solutionMoves = savedSolution?.moves || [];

let currentStep = 0;
let isPlaying = false;
let stepInProgress = false;

const backBtn = document.getElementById("back-btn");
const nextBtn = document.getElementById("next-btn");
const playBtn = document.getElementById("play-btn");

const stepInfo = document.getElementById("step-info");
const moveSequence = document.getElementById("move-sequence");

function updateControls() {
    stepInfo.textContent = `Step ${currentStep} of ${solutionMoves.length}`;

    if (currentStep === solutionMoves.length) {
        stepInfo.textContent = "Cube solved!";
    }

    moveSequence.innerHTML = "";

    solutionMoves.forEach((move, index) => {
        const item = document.createElement("span");

        item.className = "move-item";
        item.textContent = move;

        if (index < currentStep) {
            item.classList.add("completed");
        }

        if (index === currentStep) {
            item.classList.add("active");
        }

        moveSequence.appendChild(item);
    });

    backBtn.disabled =
        currentStep === 0 || stepInProgress || isPlaying;

    nextBtn.disabled =
        currentStep === solutionMoves.length ||
        stepInProgress ||
        isPlaying;

    playBtn.disabled =
        !isPlaying &&
        (stepInProgress || currentStep === solutionMoves.length);

    playBtn.textContent = isPlaying ? "Pause" : "Play";
}

async function nextMove() {
    if (
        stepInProgress ||
        currentStep >= solutionMoves.length
    ) {
        return;
    }

    stepInProgress = true;

    updateControls();

    try {
        await executeMove(solutionMoves[currentStep]);

        currentStep++;
    } finally {
        stepInProgress = false;
        updateControls();
    }
}

function inverseMove(move) {
    if (move.endsWith("2")) {
        return move;
    }

    if (move.endsWith("'")) {
        return move.slice(0, -1);
    }

    return move + "'";
}

async function previousMove() {
    if (stepInProgress || isPlaying || currentStep === 0) {
        return;
    }

    stepInProgress = true;

    updateControls();

    try {
        const move = solutionMoves[currentStep - 1];

        await executeMove(inverseMove(move));

        currentStep--;
    } finally {
        stepInProgress = false;
        updateControls();
    }
}

async function playSolution() {
    if (isPlaying) {
        isPlaying = false;
        updateControls();
        return;
    }

    if (stepInProgress) return;

    isPlaying = true;

    updateControls();

    while (
        isPlaying &&
        currentStep < solutionMoves.length
    ) {
        await nextMove();
    }

    isPlaying = false;

    updateControls();
}

async function initializeCube() {
    if (!savedSolution) {
        updateControls();

        stepInfo.textContent =
            "No solution available. Please scan a cube first.";

        return;
    }

    if (!savedSolution.cube_faces) {
        const reverseMoves = [...solutionMoves].reverse();

        for (const move of reverseMoves) {
            await executeMove(inverseMove(move), 0);
        }
    }

    updateControls();
}

nextBtn.addEventListener("click", nextMove);

backBtn.addEventListener("click", previousMove);

playBtn.addEventListener("click", playSolution);

await initializeCube();
