import React, { useEffect, useState } from "react";
import { Side, Assets, extensions, link, checkMedia } from "./model";
import { Upload, Link2, Trash2 } from "lucide-react";
const mime: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  wav: "audio/wav",
  mp3: "audio/mpeg",
  mp4: "video/mp4",
  webm: "video/webm",
};
const ext = (s: string) => s.split(".").pop()!.toLowerCase();
export function Media({
  side,
  a,
  volume,
}: {
  side: Side;
  a: Assets;
  volume: number;
}) {
  const path = side.media || "",
    data = a[path],
    type = mime[ext(path)];
  const [src, set] = useState(""),
    [error, fail] = useState(false);
  useEffect(() => {
    fail(false);
    set("");
    if (data) {
      const url = URL.createObjectURL(
        new Blob([new Uint8Array(data)], { type }),
      );
      set(url);
      return () => URL.revokeObjectURL(url);
    }
  }, [path, data]);
  if (!path) return null;
  if (path.startsWith("https://")) {
    const u = new URL(path),
      id =
        u.hostname === "youtu.be"
          ? u.pathname.slice(1)
          : /^(www\.|m\.)?youtube\.com$/.test(u.hostname)
            ? u.searchParams.get("v") ||
              u.pathname.match(/^\/(?:shorts|embed)\/(.+)/)?.[1]
            : "";
    return (
      <div>
        {id && /^[\w-]{11}$/.test(id) && (
          <iframe
            title="Video"
            src={"https://www.youtube-nocookie.com/embed/" + id}
            allowFullScreen
          />
        )}
        <button onClick={() => window.glimt.external(path)}>
          Åbn video hos {u.hostname} ↗
        </button>
      </div>
    );
  }
  if (error)
    return <p>Mediet kunne ikke vises. Kontrollér filen eller skift format.</p>;
  if (!src) return null;
  const props = {
    src,
    controls: true,
    onError: () => fail(true),
    ref: (el: HTMLMediaElement | null) => {
      if (el) el.volume = volume;
    },
  };
  return type.startsWith("image") ? (
    <img src={src} onError={props.onError} alt={side.text || "Quizbillede"} />
  ) : type.startsWith("audio") ? (
    <audio {...props} />
  ) : (
    <video {...props} />
  );
}
export function SideEditor({
  side,
  a,
  title,
  change,
  volume,
}: {
  side: Side;
  a: Assets;
  title: string;
  change: () => void;
  volume: number;
}) {
  const [url, set] = useState(
    side.media?.startsWith("https") ? side.media : "",
  );
  async function add(file?: File) {
    if (!file) return;
    const suffix = ext(file.name),
      type = mime[suffix];
    if (
      !extensions.includes(suffix) ||
      !file.size ||
      file.size > 127 * 1024 * 1024
    )
      return alert(
        "Vælg JPG, PNG, WebP, MP3, WAV, MP4 eller WebM på højst 127 MB.",
      );
    const path =
      "assets/" +
      (type.startsWith("image") ? "images" : type.split("/")[0]) +
      "/" +
      crypto.randomUUID() +
      "." +
      suffix;
    const bytes = new Uint8Array(await file.arrayBuffer());
    checkMedia(path, bytes);
    a[path] = bytes;
    side.media = path;
    set("");
    change();
  }
  return (
    <section
      className="drop"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        add(e.dataTransfer.files[0]);
      }}
    >
      <h3>{title}</h3>
      <textarea
        placeholder="Skriv tekst eller tilføj et medie"
        maxLength={8000}
        value={side.text}
        onChange={(e) => {
          side.text = e.target.value;
          change();
        }}
      />
      <label className="upload">
        <Upload /> Vælg eller slip en fil
        <input
          hidden
          type="file"
          accept={extensions.map((v) => "." + v).join(",")}
          onChange={(e) => {
            add(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      <div className="row">
        <input
          placeholder="https://… "
          value={url}
          onChange={(e) => set(e.target.value)}
        />
        <button
          title="Brug videolink"
          onClick={() => {
            if (!link.safeParse(url).success)
              return alert("Angiv et gyldigt https-link.");
            side.media = url;
            change();
          }}
        >
          <Link2 /> Brug link
        </button>
      </div>
      {side.media && (
        <>
          <Media side={side} a={a} volume={volume} />
          <button
            onClick={() => {
              delete side.media;
              set("");
              change();
            }}
          >
            <Trash2 /> Fjern medie
          </button>
        </>
      )}
    </section>
  );
}
