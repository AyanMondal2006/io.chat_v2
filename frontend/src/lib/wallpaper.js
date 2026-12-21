export const backgrounds = {
  Default: "var(--chat-canvas)",
  Midnight: "#10131c",
  Ocean: "linear-gradient(135deg, #123a54, #11575d 55%, #16344a)",
  Twilight: "linear-gradient(150deg, #22243b, #504073 52%, #75465f)",
  Meadow: "linear-gradient(145deg, #d8e9cb, #a2d6cc)",
  Peach: "linear-gradient(145deg, #fff2ce, #f3b9ae)",
};
export const defaultWallpaper = { name: "Default", pattern: true, dim: 0 };
export const wallpaperKey = (userId) => "iochat-wallpaper:" + userId;

export function loadWallpaper(userId) {
  try {
    const saved = JSON.parse(localStorage.getItem(wallpaperKey(userId)));
    if (
      saved &&
      typeof saved.pattern === "boolean" &&
      Number.isInteger(saved.dim) &&
      saved.dim >= 0 &&
      saved.dim <= 80 &&
      (Object.hasOwn(backgrounds, saved.name) ||
        (saved.name === "Color" && /^#[0-9a-f]{6}$/i.test(saved.color)) ||
        (saved.name === "Photo" &&
          /^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/.test(saved.photo)))
    )
      return saved;
  } catch {
    // Private browsing may disable device storage.
  }
  return defaultWallpaper;
}

export function photoPosition(value) {
  return Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 50;
}

export function wallpaperStyle({
  name,
  pattern,
  dim,
  color,
  photo,
  fit,
  x,
  y,
}) {
  const position =
    fit === "contain" ? "center" : `${photoPosition(x)}% ${photoPosition(y)}%`;
  const size = fit === "contain" ? "contain" : "cover";
  const base =
    name === "Photo"
      ? `url("${photo}") ${position} / ${size} no-repeat var(--chat-canvas)`
      : name === "Color"
        ? color
        : backgrounds[name];
  const shade = "rgb(0 0 0 / " + dim + "%)";
  return {
    background: "linear-gradient(" + shade + ", " + shade + "), " + base,
    "--chat-pattern": pattern ? 0.065 : 0,
  };
}

// Resize before storing so a full-size camera photo never occupies browser storage.
export async function wallpaperPhoto(file) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 10 * 1024 * 1024
  )
    throw new Error("Choose a JPEG, PNG or WebP image up to 10 MB.");
  const image = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.8);
  } finally {
    image.close();
  }
}
