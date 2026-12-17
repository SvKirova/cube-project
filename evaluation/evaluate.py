import csv
import json
import sys
from pathlib import Path
import cv2
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT / "backend"))
from color_detection import extract_sticker_colors

RESULTS = HERE / "results"
RESULTS.mkdir(exist_ok=True)
LIGHTS = ["daylight", "warm", "cool"]
COLORS = ["W", "Y", "R", "O", "G", "B"]

def convert(rgb, code):
    r, g, b = rgb
    pixel = np.float32([[[b, g, r]]]) / 255
    return cv2.cvtColor(pixel, code)[0][0].astype(float)

def to_rgb(rgb):
    return np.array(rgb, dtype=float)

def to_hsv(rgb):
    h, s, v = convert(rgb, cv2.COLOR_BGR2HSV)
    angle = np.radians(h)
    return np.array([s * v * np.cos(angle), s * v * np.sin(angle), v])

def to_lab(rgb):
    return convert(rgb, cv2.COLOR_BGR2LAB)

MODELS = {"RGB": to_rgb, "HSV": to_hsv, "CIELAB": to_lab}

def read_labels():
    path = ROOT / "dataset" / "cube_labels.csv"
    text = path.read_text(encoding="utf-8-sig")
    delimiter = ";" if ";" in text.splitlines()[0] else ","
    labels = {}
    for row in csv.DictReader(text.splitlines(), delimiter=delimiter):
        key = (row["scramble"].strip(), row["face"].strip())
        labels[key] = [row[f"p{i}"].strip().upper() for i in range(1, 10)]
    return labels

def read_face(path, corners):
    image = cv2.imread(str(path))
    square = np.float32([[0, 0], [300, 0], [300, 300], [0, 300]])
    matrix = cv2.getPerspectiveTransform(np.float32(corners), square)
    face = cv2.warpPerspective(image, matrix, (300, 300))

    preview = face.copy()
    for y in range(30, 300, 100):
        for x in range(30, 300, 100):
            cv2.rectangle(preview, (x, y), (x + 40, y + 40), (0, 0, 0), 2)
    (RESULTS / "crops").mkdir(exist_ok=True)
    cv2.imwrite(str(RESULTS / "crops" / path.name), preview)

    return extract_sticker_colors(face)

labels = read_labels()
corners = json.loads((HERE / "corners.json").read_text())
photos = {p.stem: p for p in (ROOT / "dataset" / "images").rglob("*")
          if p.suffix.lower() in (".jpg", ".jpeg")}
scrambles = sorted({s for s, _ in labels})

confusion = {m: {l: np.zeros((6, 6), int) for l in LIGHTS} for m in MODELS}
solved = {m: {l: 0 for l in LIGHTS} for m in MODELS}

for light in LIGHTS:
    for scramble in scrambles:
        faces = {}
        for (s, face), truth in labels.items():
            if s == scramble:
                name = f"{s}_{face}_{light}"
                faces[face] = (read_face(photos[name], corners[name]), truth)
        for model, to_space in MODELS.items():
            centers = {truth[4]: to_space(rgb[4]) for rgb, truth in faces.values()}
            assert len(centers) == 6, f"{scramble}: the 6 centres must be 6 different colors"
            all_right = True
            for rgb, truth in faces.values():
                for i in range(9):
                    if i == 4:
                        continue
                    value = to_space(rgb[i])
                    guess = min(centers, key=lambda c: np.linalg.norm(value - centers[c]))
                    confusion[model][light][COLORS.index(truth[i]), COLORS.index(guess)] += 1
                    all_right = all_right and guess == truth[i]
            solved[model][light] += all_right

accuracy = {m: [100 * np.trace(confusion[m][l]) / confusion[m][l].sum() for l in LIGHTS]
            for m in MODELS}

with open(RESULTS / "accuracy.csv", "w", newline="") as file:
    writer = csv.writer(file)
    writer.writerow(["model", "lighting", "accuracy_percent", "fully_correct_cubes"])
    for model in MODELS:
        for light, value in zip(LIGHTS, accuracy[model]):
            writer.writerow([model, light, f"{value:.1f}", solved[model][light]])
            print(f"{model:7} {light:9} {value:5.1f}%  cubes: {solved[model][light]}/{len(scrambles)}")

x = np.arange(len(LIGHTS))
plt.figure(figsize=(8, 5))
for i, model in enumerate(MODELS):
    plt.bar(x + (i - 1) * 0.25, accuracy[model], 0.25, label=model)
plt.xticks(x, LIGHTS)
plt.ylabel("Accuracy (%)")
plt.ylim(0, 105)
plt.legend(loc="lower right")
plt.savefig(RESULTS / "accuracy.png", dpi=150)
plt.close()

fig, axes = plt.subplots(3, 3, figsize=(11, 11))
for row, model in enumerate(MODELS):
    for col, light in enumerate(LIGHTS):
        ax, matrix = axes[row][col], confusion[model][light]
        ax.imshow(matrix, cmap="Blues")
        ax.set_title(f"{model}, {light}")
        ax.set_xticks(range(6), COLORS)
        ax.set_yticks(range(6), COLORS)
        ax.set_xlabel("guess")
        ax.set_ylabel("true")
        for i in range(6):
            for j in range(6):
                if matrix[i, j]:
                    ax.text(j, i, matrix[i, j], ha="center", va="center",
                            color="white" if matrix[i, j] > matrix.max() / 2 else "black")
plt.tight_layout()
plt.savefig(RESULTS / "confusion.png", dpi=150)

def all_faces(scramble, light):
    result = []
    for (s, face), truth in labels.items():
        if s == scramble:
            name = f"{s}_{face}_{light}"
            result.append((read_face(photos[name], corners[name]), truth))
    return result

data = {(s, l): all_faces(s, l) for s in scrambles for l in LIGHTS}

def measure(model, light, reference_light):
    to_space = MODELS[model]
    scores = []
    for s in scrambles:
        centers = {truth[4]: to_space(rgb[4]) for rgb, truth in data[s, reference_light]}
        for rgb, truth in data[s, light]:
            for i in range(9):
                if i == 4:
                    continue
                value = to_space(rgb[i])
                right = np.linalg.norm(value - centers[truth[i]])
                wrong = min(np.linalg.norm(value - c) for name, c in centers.items() if name != truth[i])
                scores.append((wrong - right) / (wrong + right + 1e-9))
    return np.array(scores)

rows = [["test", "model", "lighting", "accuracy_percent", "average_safety", "worst_safety"]]
for test, light, reference in [("same light", l, l) for l in LIGHTS] + [
        ("daylight centres", "warm", "daylight"), ("daylight centres", "cool", "daylight")]:
    for model in MODELS:
        scores = measure(model, light, reference)
        rows.append([test, model, light, f"{100 * np.mean(scores > 0):.1f}",
                     f"{scores.mean():.3f}", f"{scores.min():.3f}"])

with open(RESULTS / "extra.csv", "w", newline="") as file:
    csv.writer(file).writerows(rows)
print()
for row in rows:
    print("{:17} {:7} {:9} {:>16} {:>15} {:>13}".format(*row))