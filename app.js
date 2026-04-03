const STORAGE_KEY = "mind-map-apps-v1";

const state = {
  map: { title: "", rootId: null, nodes: {} },
  selectedId: null,
};

const el = {
  mapTitle: document.getElementById("mapTitle"),
  mapCanvas: document.getElementById("mapCanvas"),
  savedMaps: document.getElementById("savedMaps"),
  shareLink: document.getElementById("shareLink"),
  addRootBtn: document.getElementById("addRootBtn"),
  addChildBtn: document.getElementById("addChildBtn"),
  deleteBtn: document.getElementById("deleteBtn"),
  saveBtn: document.getElementById("saveBtn"),
  loadBtn: document.getElementById("loadBtn"),
  newBtn: document.getElementById("newBtn"),
  shareBtn: document.getElementById("shareBtn"),
  webShareBtn: document.getElementById("webShareBtn"),
  nodeTemplate: document.getElementById("nodeTemplate"),
};

function uid() {
  return crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random());
}

function createNode(text, parentId = null) {
  const id = uid();
  state.map.nodes[id] = { id, text, parentId, children: [] };
  if (parentId) {
    state.map.nodes[parentId].children.push(id);
  } else {
    state.map.rootId = id;
  }
  state.selectedId = id;
}

function getDepth(nodeId) {
  let depth = 0;
  let current = state.map.nodes[nodeId];
  while (current?.parentId) {
    depth += 1;
    current = state.map.nodes[current.parentId];
  }
  return depth;
}

function dfs(rootId, out = []) {
  if (!rootId) return out;
  out.push(rootId);
  state.map.nodes[rootId].children.forEach((childId) => dfs(childId, out));
  return out;
}

function setSelected(nodeId) {
  if (state.selectedId === nodeId) return;

  const prev = el.mapCanvas.querySelector(`.node[data-node-id="${state.selectedId}"]`);
  prev?.classList.remove("selected");

  state.selectedId = nodeId;
  const next = el.mapCanvas.querySelector(`.node[data-node-id="${nodeId}"]`);
  next?.classList.add("selected");
}

function render() {
  el.mapTitle.value = state.map.title;
  el.mapCanvas.innerHTML = "";

  if (!state.map.rootId) {
    el.mapCanvas.innerHTML = "<p>まずは「ルート作成」を押して開始してください。</p>";
    return;
  }

  dfs(state.map.rootId).forEach((nodeId) => {
    const nodeData = state.map.nodes[nodeId];
    const fragment = el.nodeTemplate.content.cloneNode(true);
    const nodeEl = fragment.querySelector(".node");
    const input = fragment.querySelector(".node-input");

    nodeEl.style.setProperty("--depth", String(getDepth(nodeId)));
    nodeEl.dataset.nodeId = nodeId;
    input.value = nodeData.text;

    if (nodeId === state.selectedId) {
      nodeEl.classList.add("selected");
    }

    nodeEl.addEventListener("click", (event) => {
      if (event.target === input) return;
      setSelected(nodeId);
    });

    input.addEventListener("focus", () => {
      setSelected(nodeId);
    });

    input.addEventListener("input", (event) => {
      state.map.nodes[nodeId].text = event.target.value;
    });

    el.mapCanvas.appendChild(fragment);
  });
}

function removeNode(nodeId) {
  const node = state.map.nodes[nodeId];
  if (!node) return;

  node.children.forEach((childId) => removeNode(childId));

  if (node.parentId) {
    const parent = state.map.nodes[node.parentId];
    parent.children = parent.children.filter((id) => id !== nodeId);
  }

  delete state.map.nodes[nodeId];

  if (state.map.rootId === nodeId) {
    state.map.rootId = null;
  }
}

function getSavedMaps() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

function saveMaps(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function refreshSavedList() {
  const data = getSavedMaps();
  const names = Object.keys(data);
  el.savedMaps.innerHTML = "";
  names.forEach((name) => {
    const option = document.createElement("option");
    option.value = name;
    option.textContent = name;
    el.savedMaps.appendChild(option);
  });
}

function resetMap() {
  state.map = { title: "", rootId: null, nodes: {} };
  state.selectedId = null;
  el.shareLink.value = "";
  render();
}

function exportMap() {
  return btoa(unescape(encodeURIComponent(JSON.stringify(state.map))));
}

function importMap(serialized) {
  try {
    const decoded = decodeURIComponent(escape(atob(serialized)));
    const parsed = JSON.parse(decoded);
    if (!parsed.nodes || !parsed.rootId) throw new Error("invalid");
    state.map = parsed;
    state.selectedId = parsed.rootId;
    render();
    return true;
  } catch {
    alert("共有データの読み込みに失敗しました。");
    return false;
  }
}

el.addRootBtn.addEventListener("click", () => {
  if (state.map.rootId) {
    alert("ルートは1つです。新規作成する場合は「新規」を押してください。");
    return;
  }
  createNode("中心トピック");
  render();
});

el.addChildBtn.addEventListener("click", () => {
  if (!state.selectedId) {
    alert("親となるノードを選択してください。");
    return;
  }
  createNode("新しいアイデア", state.selectedId);
  render();
});

el.deleteBtn.addEventListener("click", () => {
  if (!state.selectedId) return;
  const target = state.selectedId;
  state.selectedId = null;
  removeNode(target);
  if (state.map.rootId) {
    state.selectedId = state.map.rootId;
  }
  render();
});

el.saveBtn.addEventListener("click", () => {
  const name = el.mapTitle.value.trim();
  if (!name) {
    alert("マップ名を入力してください。");
    return;
  }
  state.map.title = name;
  const data = getSavedMaps();
  data[name] = state.map;
  saveMaps(data);
  refreshSavedList();
  alert("保存しました。");
});

el.loadBtn.addEventListener("click", () => {
  const name = el.savedMaps.value;
  if (!name) return;
  const data = getSavedMaps();
  const loaded = data[name];
  if (!loaded) return;
  state.map = loaded;
  state.selectedId = loaded.rootId;
  render();
});

el.newBtn.addEventListener("click", resetMap);

el.shareBtn.addEventListener("click", async () => {
  if (!state.map.rootId) {
    alert("共有するマップを作成してください。");
    return;
  }
  const params = new URLSearchParams(location.search);
  params.set("map", exportMap());
  const url = `${location.origin}${location.pathname}?${params.toString()}`;
  el.shareLink.value = url;
  try {
    await navigator.clipboard.writeText(url);
  } catch {
    // clipboard permission denied
  }
});

el.webShareBtn.addEventListener("click", async () => {
  if (!el.shareLink.value) {
    el.shareBtn.click();
  }
  if (!el.shareLink.value) return;

  if (navigator.share) {
    try {
      await navigator.share({
        title: state.map.title || "Mind Map",
        text: "マインドマップを共有します",
        url: el.shareLink.value,
      });
    } catch {
      // user cancelled
    }
  } else {
    alert("この端末では共有シートが利用できません。リンクをコピーして共有してください。");
  }
});

el.mapTitle.addEventListener("input", (event) => {
  state.map.title = event.target.value;
});

function bootFromUrl() {
  const params = new URLSearchParams(location.search);
  const serialized = params.get("map");
  if (!serialized) return;
  importMap(serialized);
}

refreshSavedList();
bootFromUrl();
render();
