import { describe, expect, it } from "vitest";
import { renameForMime, shouldCompressImage } from "@/lib/media/compress-image";

function imageFile(type: string, size: number): File {
  return new File([new Uint8Array(size)], `sample.${type.split("/")[1]}`, { type });
}

describe("image compression decisions", () => {
  it("compresses large supported images", () => {
    expect(shouldCompressImage(imageFile("image/png", 500_000))).toBe(true);
    expect(shouldCompressImage(imageFile("image/jpeg", 500_000))).toBe(true);
    expect(shouldCompressImage(imageFile("image/webp", 500_000))).toBe(true);
  });

  it("leaves small images, GIFs and documents alone", () => {
    expect(shouldCompressImage(imageFile("image/png", 100_000))).toBe(false);
    expect(shouldCompressImage(imageFile("image/gif", 1_000_000))).toBe(false);
    expect(shouldCompressImage(imageFile("application/pdf", 1_000_000))).toBe(false);
  });

  it("renames the extension when the MIME type changes", () => {
    expect(renameForMime("photo.png", "image/webp")).toBe("photo.webp");
    expect(renameForMime("photo", "image/webp")).toBe("photo.webp");
    expect(renameForMime("photo.jpeg", "image/jpeg")).toBe("photo.jpg");
  });
});
