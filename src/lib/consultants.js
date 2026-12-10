// Photos of the two clerking consultants (fictional characters).
const PHOTOS = {
  thunder: { face: "/consultants/thunder-face.webp", body: "/consultants/thunder.webp" },
  ngozi: { face: "/consultants/ngozi-face.webp", body: "/consultants/ngozi.webp" },
};

export const consultantPhoto = (id) => PHOTOS[id] || null;
