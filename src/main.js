const sceneList = document.querySelector("#scene-list");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const mediaLabels = {
  original: "Original Video",
  swr: "Dynamic Scene Reconstruction",
  rollout: "Query-Conditioned Physical Rollout",
};

function createContextLine(label, value) {
  const line = document.createElement("p");
  const term = document.createElement("strong");
  term.textContent = `${label} · `;
  line.title = `${label}: ${value}`;
  line.append(term, value);
  return line;
}

function createMediaCell(scene, type) {
  const figure = document.createElement("figure");
  figure.className = "media-cell";
  const source = scene[type];

  if (source) {
    const video = document.createElement("video");
    const sceneLabel = `${scene.dataset} ${scene.name}`;
    video.src = source;
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = "metadata";
    video.setAttribute("aria-label", `${mediaLabels[type]} for ${sceneLabel}`);
    if (!reducedMotion.matches) {
      video.autoplay = true;
    }
    figure.append(video);

    if (type === "rollout" && scene.question && scene.rolloutAction) {
      const context = document.createElement("div");
      context.className = "rollout-context";
      context.append(
        createContextLine("Q", scene.question),
        createContextLine("Rollout", scene.rolloutAction),
      );
      figure.append(context);
    }
  } else {
    const placeholder = document.createElement("div");
    placeholder.className = "media-placeholder";
    placeholder.setAttribute("role", "img");
    placeholder.setAttribute(
      "aria-label",
      `${mediaLabels[type]} for ${scene.dataset} ${scene.name} has not been added yet`,
    );
    const label = document.createElement("span");
    label.textContent = "Video asset pending";
    placeholder.append(label);
    figure.append(placeholder);
  }

  const caption = document.createElement("figcaption");
  caption.textContent = mediaLabels[type];
  figure.append(caption);
  return figure;
}

function renderScenes(scenes) {
  const fragment = document.createDocumentFragment();

  scenes.forEach((scene) => {
    const article = document.createElement("article");
    article.className = "scene-row";

    const heading = document.createElement("h3");
    heading.className = "scene-label";
    const prefix = document.createElement("span");
    prefix.textContent = scene.dataset;
    heading.append(prefix);

    if (scene.name) {
      const name = document.createElement("strong");
      name.textContent = scene.name;
      heading.append(name);
    }

    const media = document.createElement("div");
    media.className = "scene-media";
    media.append(
      createMediaCell(scene, "original"),
      createMediaCell(scene, "swr"),
      createMediaCell(scene, "rollout"),
    );

    article.append(heading, media);
    fragment.append(article);
  });

  sceneList.replaceChildren(fragment);
  sceneList.setAttribute("aria-busy", "false");
  observeVideos();
  restoreDownstreamHashPosition();
}

function renderSceneError() {
  const message = document.createElement("p");
  message.setAttribute("role", "status");
  message.textContent = "Scene data could not be loaded.";
  sceneList.replaceChildren(message);
  sceneList.setAttribute("aria-busy", "false");
  restoreDownstreamHashPosition();
}

function restoreDownstreamHashPosition() {
  if (!window.location.hash) return;

  const target = document.getElementById(window.location.hash.slice(1));
  const targetFollowsScenes =
    target && sceneList.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING;

  if (targetFollowsScenes) {
    window.requestAnimationFrame(() => {
      const headerHeight = document.querySelector(".site-header").offsetHeight;
      window.scrollTo({ top: target.offsetTop - headerHeight, behavior: "instant" });
    });
  }
}

function observeVideos() {
  const videos = document.querySelectorAll(".scene-media video");
  if (!videos.length || reducedMotion.matches) return;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        const video = entry.target;
        if (entry.isIntersecting) {
          video.play().catch(() => {});
        } else {
          video.pause();
        }
      });
    },
    { rootMargin: "150px 0px", threshold: 0.15 },
  );

  videos.forEach((video) => observer.observe(video));
}

fetch("public/assets/data/scenes.json")
  .then((response) => {
    if (!response.ok) throw new Error(`Scene data request failed: ${response.status}`);
    return response.json();
  })
  .then(renderScenes)
  .catch(renderSceneError);

const dialog = document.querySelector(".figure-dialog");
const dialogImage = dialog.querySelector("img");
const dialogClose = dialog.querySelector(".dialog-close");

document.querySelectorAll(".figure-open").forEach((button) => {
  button.addEventListener("click", () => {
    const preview = button.querySelector("img");
    dialogImage.src = button.dataset.image;
    dialogImage.alt = preview.alt;
    dialog.showModal();
  });
});

dialogClose.addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});

const bibtexCopy = document.querySelector(".bibtex-copy");
const bibtexCode = document.querySelector(".bibtex-code code");
const bibtexCopyLabel = bibtexCopy?.querySelector(".bibtex-copy-label");
let bibtexCopyReset;

function copyWithSelection(text) {
  const textArea = document.createElement("textarea");
  textArea.className = "clipboard-fallback";
  textArea.value = text;
  textArea.setAttribute("readonly", "");
  document.body.append(textArea);

  let copied = false;

  try {
    textArea.select();
    textArea.setSelectionRange(0, textArea.value.length);
    copied = document.execCommand("copy");
  } finally {
    textArea.remove();
  }

  if (!copied) throw new Error("Clipboard copy command failed");
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Fall through to selection-based copying when clipboard permission is unavailable.
    }
  }

  copyWithSelection(text);
}

if (bibtexCopy && bibtexCode && bibtexCopyLabel) {
  bibtexCopy.addEventListener("click", async () => {
    window.clearTimeout(bibtexCopyReset);
    bibtexCopy.classList.remove("is-copied", "is-error");

    try {
      await copyText(bibtexCode.textContent.trim());
      bibtexCopyLabel.textContent = "Copied";
      bibtexCopy.setAttribute("aria-label", "BibTeX citation copied");
      bibtexCopy.classList.add("is-copied");
    } catch {
      bibtexCopyLabel.textContent = "Copy failed";
      bibtexCopy.setAttribute("aria-label", "BibTeX citation copy failed");
      bibtexCopy.classList.add("is-error");
    }

    bibtexCopyReset = window.setTimeout(() => {
      bibtexCopyLabel.textContent = "Copy";
      bibtexCopy.setAttribute("aria-label", "Copy BibTeX citation");
      bibtexCopy.classList.remove("is-copied", "is-error");
    }, 2000);
  });
}
