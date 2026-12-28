import cv2
import numpy as np
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from color_detection import extract_sticker_colors
from cube_solver import (
    solve_cube_state,
    identify_sticker_colors,
    solve_classified_cube
)

app = FastAPI(title="Rubik's Cube Scanner API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

async def read_face(upload: UploadFile, face_id: str):
    data = await upload.read()
    image = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        raise HTTPException(status_code=400, detail=f"Face {face_id}: not a valid image")
    return image

@app.get("/health")
def health():
    return {"status": "ok"}

@app.post("/extract-colors")
async def extract_colors(
    U: UploadFile = File(...),
    R: UploadFile = File(...),
    F: UploadFile = File(...),
    D: UploadFile = File(...),
    L: UploadFile = File(...),
    B: UploadFile = File(...),
):
    faces = {"U": U, "R": R, "F": F, "D": D, "L": L, "B": B}
    result = {}
    for face_id, upload in faces.items():
        image = await read_face(upload, face_id)
        result[face_id] = extract_sticker_colors(image)
    return {"colors": result}


@app.post("/classify-colors")
async def classify_colors(payload: dict):
    colors = payload.get("colors")

    if not colors:
        raise HTTPException(
            status_code=400,
            detail="No cube colors provided"
        )

    try:
        cube_faces = identify_sticker_colors(colors)

        return {"cube_faces": cube_faces}

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

@app.post("/solve")
async def solve(payload: dict):

    try:
        if "cube_faces" in payload:
            moves = solve_classified_cube(payload["cube_faces"])

        elif "colors" in payload:
            moves = solve_cube_state(payload["colors"])

        else:
            raise ValueError("No cube colors provided")

        return {"moves": moves}

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )