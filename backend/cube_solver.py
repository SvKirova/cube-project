import cv2
import numpy as np
import kociemba

FACE_ORDER = ["U", "R", "F", "D", "L", "B"]

class InvalidCubeError(ValueError):
    pass

def rgb_to_lab(rgb):
    if not isinstance(rgb, (list, tuple, np.ndarray)) or len(rgb) != 3:
        raise ValueError("Each color must contain three RGB values")

    r, g, b = rgb
    pixel = np.uint8([[[b, g, r]]])
    lab = cv2.cvtColor(pixel, cv2.COLOR_BGR2LAB)

    return lab[0][0].astype(float)

def identify_sticker_colors(colors):
    center_colors = {}

    for face in FACE_ORDER:
        if face not in colors or len(colors[face]) != 9:
            raise ValueError(
                f"Face {face} must contain exactly 9 colors"
            )

        center_colors[face] = rgb_to_lab(colors[face][4])

    for i, face1 in enumerate(FACE_ORDER):
        for face2 in FACE_ORDER[i + 1:]:
            distance = np.linalg.norm(
                center_colors[face1] - center_colors[face2]
            )

            if distance < 15:
                raise ValueError(
                    f"Center colors of {face1} and {face2} are too similar"
                )

    cube_faces = {}

    for face in FACE_ORDER:
        identified_colors = []

        for rgb in colors[face]:
            sticker_lab = rgb_to_lab(rgb)

            closest_face = min(
                FACE_ORDER,
                key=lambda current_face: np.linalg.norm(
                    sticker_lab - center_colors[current_face]
                )
            )

            identified_colors.append(closest_face)

        cube_faces[face] = identified_colors

    return cube_faces

def solve_cube_state(colors):
    cube_faces = identify_sticker_colors(colors)
    return solve_classified_cube(cube_faces)

def solve_classified_cube(cube_faces):
    if not isinstance(cube_faces, dict):
        raise InvalidCubeError("Invalid cube faces")

    cube_string = ""

    for face in FACE_ORDER:
        stickers = cube_faces.get(face)

        if not isinstance(stickers, list) or len(stickers) != 9:
            raise InvalidCubeError(
                f"Face {face} must contain exactly 9 stickers"
            )

        if any(sticker not in FACE_ORDER for sticker in stickers):
            raise InvalidCubeError(
                f"Face {face} contains invalid colors"
            )

        if stickers[4] != face:
            raise InvalidCubeError(
                f"Invalid center sticker on face {face}"
            )

        cube_string += "".join(stickers)

    for face in FACE_ORDER:
        count = cube_string.count(face)

        if count != 9:
            raise InvalidCubeError(
                f"Invalid cube: {face} appears {count} times instead of 9"
            )

    solved_cube = "".join(face * 9 for face in FACE_ORDER)

    if cube_string == solved_cube:
        return []

    try:
        solution = kociemba.solve(cube_string)
        return solution.split()

    except (ValueError, RuntimeError) as error:
        raise InvalidCubeError(
            "The cube arrangement is not a valid, physically possible Rubik's Cube."
        ) from error

    except Exception as error:
        message = str(error).lower()

        if any(term in message for term in [
            "invalid",
            "cube",
            "edge",
            "corner",
            "parity",
            "orientation",
            "facelet"
        ]):
            raise InvalidCubeError(
                "The cube arrangement is not a valid, physically possible Rubik's Cube."
            ) from error

        raise