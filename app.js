(() => {
  "use strict";

  const SESSION_KEY = "modular_sprite_rig_draft_v1";
  const PRESETS_STORAGE_KEY = "deaw_2d_animator_presets_v1";
  const GH_CONFIG_KEY = "deaw_2d_animator_gh_config";
  const GEMINI_KEY_STORAGE = "deaw_2d_animator_gemini_key";
  const DIRS_4 = ["N", "E", "S", "W"];
  const DIRS_8 = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const ALL_DIRS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

  function createDefaultDirections() {
    const obj = {};
    for (const d of ALL_DIRS) {
      const isWest = d.includes("W");
      obj[d] = {
        flipX: isWest,
        flipY: false,
        offsetX: 0,
        offsetY: 0,
        rotation: 0,
      };
    }
    return obj;
  }

  // Application State
  const state = {
    projectName: "HeroCharacter_01",
    mode: "slice", // "slice" | "rig"
    tool: "select", // "select" | "pivot" | "pan"
    sheetDataUrl: null,
    sheetImg: null,
    cropBoxes: [], // { id, pose, partName, x, y, w, h }
    selectedCropId: null,
    selectedCropIds: [],
    parts: [], // { id, name, pose, width, height, pivotX, pivotY, posX, posY, rotation, zIndex, flipX, flipY, parentId, dataUrl, img }
    selectedPartId: null,
    sockets: [], // { id, name, parentId, offsetX, offsetY, rotation, scale, zOffset, flipX, dataUrl, img }
    selectedSocketId: null,
    activePose: "STAND",
    directionMode: 4, // 4 | 8
    activeDirection: "S",
    directions: createDefaultDirections(),
    view: {
      zoom: 1,
      panX: 0,
      panY: 0,
      showBones: true,
      showPivots: true,
      showSockets: true,
      showGrid: true,
      showCropCenter: true,
      snapToPixels: true,
      showRigGuides: true,
    },
    anim: {
      playing: true,
      preset: "idle",
      speed: 1.0,
      time: 0,
      zoom: 1.05,
      panX: 0,
      panY: 0,
      snapToGround: true,
      autoBalance: true,
    },
    face: {
      blinkEnabled: true,
      blinkInterval: 3.0,
      eyeCount: 2,
      eyeSpacing: 22,
      eyeOffsetX: 0,
      eyeOffsetY: -4,
      eyeScale: 1,
      eyeZ: 0.7,
      eyeOpenUrl: null,
      eyeOpenImg: null,
      eyeClosedUrl: null,
      eyeClosedImg: null,
      mouthMode: "talk", // "off" | "talk" | "pose"
      mouthOffsetX: 0,
      mouthOffsetY: 12,
      mouthScale: 1,
      mouthZ: 0.8,
      mouthClosedUrl: null,
      mouthClosedImg: null,
      mouthHalfUrl: null,
      mouthHalfImg: null,
      mouthOpenUrl: null,
      mouthOpenImg: null,
    },
  };

  // Runtime transient state (not saved)
  const runtime = {
    isDragging: false,
    dragType: null, // "pan" | "crop-move" | "crop-resize" | "part-move"
    dragHandle: null,
    dragStartScreen: { x: 0, y: 0 },
    dragStartWorld: { x: 0, y: 0 },
    dragStartObj: null,
    spacePressed: false,
    lastFrameTime: performance.now(),
    saveTimer: null,
    sheetPixelCache: null,
    activeSnapGuides: { x: [], y: [] },
    marqueeRect: null,
    selectionRegion: null,
    copiedBoxStyle: null,
    copiedPoseLayout: null,
    copiedLayerStyle: null,
    copiedPoseRig: null,
    copiedSocketStyle: null,
    copiedLayerOrder: null,
    contextTargetBoxId: null,
    undoStack: [],
    imgCache: new Map(),
    lastSelectedType: null, // "crop" | "part" | "socket"
  };

  // DOM References
  const el = {
    projectNameInput: document.getElementById("projectNameInput"),
    draftStatusText: document.getElementById("draftStatusText"),
    btnImportJson: document.getElementById("btnImportJson"),
    importJsonInput: document.getElementById("importJsonInput"),
    btnExportJson: document.getElementById("btnExportJson"),
    btnExportGif: document.getElementById("btnExportGif"),
    btnSaveProject: document.getElementById("btnSaveProject"),
    btnLoadProject: document.getElementById("btnLoadProject"),
    btnCopySnippet: document.getElementById("btnCopySnippet"),
    btnResetDraft: document.getElementById("btnResetDraft"),

    dropZone: document.getElementById("dropZone"),
    sheetFileInput: document.getElementById("sheetFileInput"),
    btnLoadSample: document.getElementById("btnLoadSample"),
    sheetInfo: document.getElementById("sheetInfo"),

    sliceRows: document.getElementById("sliceRows"),
    sliceCols: document.getElementById("sliceCols"),
    rowLabelsInput: document.getElementById("rowLabelsInput"),
    colLabelsInput: document.getElementById("colLabelsInput"),
    slicePadding: document.getElementById("slicePadding"),
    alphaThreshold: document.getElementById("alphaThreshold"),
    btnGenerateGrid: document.getElementById("btnGenerateGrid"),
    btnCreateStandStarter: document.getElementById("btnCreateStandStarter"),
    btnAutoDetect: document.getElementById("btnAutoDetect"),
    chkIncludeText: document.getElementById("chkIncludeText"),
    btnDetectIslands: document.getElementById("btnDetectIslands"),
    btnAddCropBox: document.getElementById("btnAddCropBox"),
    btnDeleteCropBox: document.getElementById("btnDeleteCropBox"),
    btnSelectAllCrops: document.getElementById("btnSelectAllCrops"),
    btnSnapSelectedBox: document.getElementById("btnSnapSelectedBox"),
    btnAutoCenterBoxes: document.getElementById("btnAutoCenterBoxes"),
    btnAutoSliceExtract: document.getElementById("btnAutoSliceExtract"),
    cropGalleryList: document.getElementById("cropGalleryList"),
    cropGalleryCount: document.getElementById("cropGalleryCount"),
    btnToggleAllInAnim: document.getElementById("btnToggleAllInAnim"),
    btnSyncCheckedToRig: document.getElementById("btnSyncCheckedToRig"),
    poseSetsList: document.getElementById("poseSetsList"),

    btnAutoRig: document.getElementById("btnAutoRig"),
    btnAutoPivots: document.getElementById("btnAutoPivots"),
    btnAutoCenterPivots: document.getElementById("btnAutoCenterPivots"),
    btnSymmetrizeLimbs: document.getElementById("btnSymmetrizeLimbs"),
    btnSmartAutoDesign: document.getElementById("btnSmartAutoDesign"),
    geminiApiKeyInput: document.getElementById("geminiApiKeyInput"),
    btnGeminiAutoDesign: document.getElementById("btnGeminiAutoDesign"),
    geminiStatusMsg: document.getElementById("geminiStatusMsg"),
    activePoseSelect: document.getElementById("activePoseSelect"),
    btnCopyPoseRig: document.getElementById("btnCopyPoseRig"),
    btnPastePoseRig: document.getElementById("btnPastePoseRig"),
    btnPastePoseRigAll: document.getElementById("btnPastePoseRigAll"),
    boneTreeList: document.getElementById("boneTreeList"),

    newSocketNameSelect: document.getElementById("newSocketNameSelect"),
    newSocketName: document.getElementById("newSocketName"),
    newSocketCategory: document.getElementById("newSocketCategory"),
    newSocketParent: document.getElementById("newSocketParent"),
    btnAddSocket: document.getElementById("btnAddSocket"),
    btnPresetSockets: document.getElementById("btnPresetSockets"),
    socketList: document.getElementById("socketList"),
    socketDetailCard: document.getElementById("socketDetailCard"),
    selectedSocketLabel: document.getElementById("selectedSocketLabel"),
    btnCopySocketStyle: document.getElementById("btnCopySocketStyle"),
    btnPasteSocketStyle: document.getElementById("btnPasteSocketStyle"),
    sockNameSelect: document.getElementById("sockNameSelect"),
    sockNameInput: document.getElementById("sockNameInput"),
    sockCategory: document.getElementById("sockCategory"),
    sockParentSelect: document.getElementById("sockParentSelect"),
    equipFileInput: document.getElementById("equipFileInput"),
    btnDemoWeapon: document.getElementById("btnDemoWeapon"),
    btnDemoHat: document.getElementById("btnDemoHat"),
    btnClearEquipImg: document.getElementById("btnClearEquipImg"),
    sockOffX: document.getElementById("sockOffX"),
    sockOffY: document.getElementById("sockOffY"),
    sockRot: document.getElementById("sockRot"),
    sockScale: document.getElementById("sockScale"),
    sockZ: document.getElementById("sockZ"),
    sockFlipX: document.getElementById("sockFlipX"),
    btnDeleteSocket: document.getElementById("btnDeleteSocket"),

    btnModeSlice: document.getElementById("btnModeSlice"),
    btnModeRig: document.getElementById("btnModeRig"),
    rigToolsGroup: document.getElementById("rigToolsGroup"),
    btnDeleteSelected: document.getElementById("btnDeleteSelected"),
    btnUndo: document.getElementById("btnUndo"),
    btnCopyLayerStyle: document.getElementById("btnCopyLayerStyle"),
    btnToolPivot: document.getElementById("btnToolPivot"),
    btnPrevItem: document.getElementById("btnPrevItem"),
    btnNextItem: document.getElementById("btnNextItem"),
    btnQuickSelectAll: document.getElementById("btnQuickSelectAll"),
    btnQuickFlipX: document.getElementById("btnQuickFlipX"),
    btnQuickFlipY: document.getElementById("btnQuickFlipY"),
    btnToggleInspector: document.getElementById("btnToggleInspector"),
    btnToggleDirection: document.getElementById("btnToggleDirection"),
    btnQuickDetectIslands: document.getElementById("btnQuickDetectIslands"),
    btnQuickAutoSlice: document.getElementById("btnQuickAutoSlice"),
    inspectorCard: document.getElementById("inspectorCard"),
    directionBar: document.getElementById("directionBar"),
    directionCard: document.getElementById("directionCard"),
    chkShowBones: document.getElementById("chkShowBones"),
    chkShowPivots: document.getElementById("chkShowPivots"),
    chkShowSockets: document.getElementById("chkShowSockets"),
    chkShowGrid: document.getElementById("chkShowGrid"),
    chkShowCropCenter: document.getElementById("chkShowCropCenter"),
    chkSnapPixels: document.getElementById("chkSnapPixels"),
    chkShowRigGuides: document.getElementById("chkShowRigGuides"),
    btnZoomOut: document.getElementById("btnZoomOut"),
    btnZoomIn: document.getElementById("btnZoomIn"),
    btnZoomReset: document.getElementById("btnZoomReset"),
    zoomLabel: document.getElementById("zoomLabel"),

    btnDir4: document.getElementById("btnDir4"),
    btnDir8: document.getElementById("btnDir8"),
    directionButtons: document.getElementById("directionButtons"),

    canvasWrapper: document.getElementById("canvasWrapper"),
    mainCanvas: document.getElementById("mainCanvas"),
    canvasHint: document.getElementById("canvasHint"),
    statusCoords: document.getElementById("statusCoords"),
    statusSelection: document.getElementById("statusSelection"),
    statusPartsCount: document.getElementById("statusPartsCount"),

    activeDirBadge: document.getElementById("activeDirBadge"),
    btnCopyDirToAll: document.getElementById("btnCopyDirToAll"),
    dirFlipX: document.getElementById("dirFlipX"),
    dirFlipY: document.getElementById("dirFlipY"),
    dirOffsetX: document.getElementById("dirOffsetX"),
    dirOffsetY: document.getElementById("dirOffsetY"),
    dirRotation: document.getElementById("dirRotation"),

    inspectorEmpty: document.getElementById("inspectorEmpty"),
    cropInspector: document.getElementById("cropInspector"),
    cropPoseInput: document.getElementById("cropPoseInput"),
    cropPartInput: document.getElementById("cropPartInput"),
    cropX: document.getElementById("cropX"),
    cropY: document.getElementById("cropY"),
    cropW: document.getElementById("cropW"),
    cropH: document.getElementById("cropH"),

    partInspector: document.getElementById("partInspector"),
    partNameInput: document.getElementById("partNameInput"),
    partParentSelect: document.getElementById("partParentSelect"),
    partPivotX: document.getElementById("partPivotX"),
    partPivotY: document.getElementById("partPivotY"),
    partPosX: document.getElementById("partPosX"),
    partPosY: document.getElementById("partPosY"),
    partRot: document.getElementById("partRot"),
    partZIndex: document.getElementById("partZIndex"),
    partFlipX: document.getElementById("partFlipX"),
    partFlipY: document.getElementById("partFlipY"),
    partLocked: document.getElementById("partLocked"),

    layerList: document.getElementById("layerList"),
    btnCopyLayerOrder: document.getElementById("btnCopyLayerOrder"),
    btnPasteLayerOrder: document.getElementById("btnPasteLayerOrder"),
    btnPasteLayerOrderAll: document.getElementById("btnPasteLayerOrderAll"),

    btnPlayAnim: document.getElementById("btnPlayAnim"),
    btnAnimZoomOut: document.getElementById("btnAnimZoomOut"),
    btnAnimZoomIn: document.getElementById("btnAnimZoomIn"),
    btnAnimZoomFit: document.getElementById("btnAnimZoomFit"),
    animZoomLabel: document.getElementById("animZoomLabel"),
    chkAnimSnapGround: document.getElementById("chkAnimSnapGround"),
    chkAnimAutoBalance: document.getElementById("chkAnimAutoBalance"),
    animSpeed: document.getElementById("animSpeed"),

    chkBlinkEnabled: document.getElementById("chkBlinkEnabled"),
    eyeOpenFile: document.getElementById("eyeOpenFile"),
    eyeClosedFile: document.getElementById("eyeClosedFile"),
    btnDemoEyes: document.getElementById("btnDemoEyes"),
    btnDemoEyes1: document.getElementById("btnDemoEyes1"),
    btnClearEyes: document.getElementById("btnClearEyes"),
    eyeCountSelect: document.getElementById("eyeCountSelect"),
    eyeSpacing: document.getElementById("eyeSpacing"),
    btnFaceLeft: document.getElementById("btnFaceLeft"),
    btnFaceCenter: document.getElementById("btnFaceCenter"),
    btnFaceRight: document.getElementById("btnFaceRight"),
    eyeOffX: document.getElementById("eyeOffX"),
    eyeOffY: document.getElementById("eyeOffY"),
    eyeScale: document.getElementById("eyeScale"),
    eyeInterval: document.getElementById("eyeInterval"),

    mouthModeSelect: document.getElementById("mouthModeSelect"),
    mouthClosedFile: document.getElementById("mouthClosedFile"),
    mouthHalfFile: document.getElementById("mouthHalfFile"),
    mouthOpenFile: document.getElementById("mouthOpenFile"),
    btnDemoMouth: document.getElementById("btnDemoMouth"),
    btnClearMouth: document.getElementById("btnClearMouth"),
    mouthOffX: document.getElementById("mouthOffX"),
    mouthOffY: document.getElementById("mouthOffY"),
    eyeMouthGap: document.getElementById("eyeMouthGap"),
    eyeMouthGapVal: document.getElementById("eyeMouthGapVal"),
    mouthScale: document.getElementById("mouthScale"),
    mouthZ: document.getElementById("mouthZ"),
    animSpeedVal: document.getElementById("animSpeedVal"),
    animPreviewCanvas: document.getElementById("animPreviewCanvas"),

    snippetModal: document.getElementById("snippetModal"),
    snippetCodeArea: document.getElementById("snippetCodeArea"),
    btnCloseModal: document.getElementById("btnCloseModal"),
    btnCloseModal2: document.getElementById("btnCloseModal2"),
    btnCopySnippetModal: document.getElementById("btnCopySnippetModal"),
    inputModal: document.getElementById("inputModal"),
    inputModalTitle: document.getElementById("inputModalTitle"),
    inputModalLabel: document.getElementById("inputModalLabel"),
    inputModalField: document.getElementById("inputModalField"),
    btnCloseInputModal: document.getElementById("btnCloseInputModal"),
    btnInputModalCancel: document.getElementById("btnInputModalCancel"),
    btnInputModalOk: document.getElementById("btnInputModalOk"),
    githubModal: document.getElementById("githubModal"),
    btnCloseGithubModal: document.getElementById("btnCloseGithubModal"),
    btnCloseGithubModal2: document.getElementById("btnCloseGithubModal2"),
    modalProjectNameInput: document.getElementById("modalProjectNameInput"),
    modalProjectStatus: document.getElementById("modalProjectStatus"),
    btnSaveProjectConfirm: document.getElementById("btnSaveProjectConfirm"),
    btnExportFullProject: document.getElementById("btnExportFullProject"),
    btnImportFullProject: document.getElementById("btnImportFullProject"),
    ghRepoInput: document.getElementById("ghRepoInput"),
    ghBranchInput: document.getElementById("ghBranchInput"),
    ghTokenInput: document.getElementById("ghTokenInput"),
    btnGhRefreshList: document.getElementById("btnGhRefreshList"),
    ghFileList: document.getElementById("ghFileList"),
    cropContextMenu: document.getElementById("cropContextMenu"),
    ctxMenuHeader: document.getElementById("ctxMenuHeader"),
    ctxAddToRig: document.getElementById("ctxAddToRig"),
    ctxToggleInAnim: document.getElementById("ctxToggleInAnim"),
    ctxRenameBox: document.getElementById("ctxRenameBox"),
    ctxCopyBoxStyle: document.getElementById("ctxCopyBoxStyle"),
    ctxPasteBoxStyle: document.getElementById("ctxPasteBoxStyle"),
    ctxCopyPoseRow: document.getElementById("ctxCopyPoseRow"),
    ctxPastePoseTargets: document.getElementById("ctxPastePoseTargets"),
    ctxPastePoseAll: document.getElementById("ctxPastePoseAll"),
    toastContainer: document.getElementById("toastContainer"),
  };

  const ctx = el.mainCanvas.getContext("2d");
  const animCtx = el.animPreviewCanvas.getContext("2d");

  // Utilities
  function uid(prefix = "id") {
    return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
  }

  let inputModalCallback = null;
  function openInputModal(title, label, defaultValue, onConfirm) {
    el.inputModalTitle.textContent = title;
    el.inputModalLabel.textContent = label;
    el.inputModalField.value = defaultValue || "";
    inputModalCallback = onConfirm;
    el.inputModal.hidden = false;
    setTimeout(() => {
      el.inputModalField.focus();
      el.inputModalField.select();
    }, 30);
  }
  function closeInputModal() {
    el.inputModal.hidden = true;
    inputModalCallback = null;
  }

  function showToast(msg) {
    const div = document.createElement("div");
    div.className = "toast";
    div.textContent = msg;
    el.toastContainer.appendChild(div);
    setTimeout(() => div.remove(), 3200);
  }

  function loadImageFromUrl(url) {
    if (runtime.imgCache.has(url)) {
      return Promise.resolve(runtime.imgCache.get(url));
    }
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        runtime.imgCache.set(url, img);
        resolve(img);
      };
      img.onerror = reject;
      img.src = url;
    });
  }

  // =========================================================
  // UNDO HISTORY (Ctrl+Z)
  // =========================================================
  function pushUndoSnapshot() {
    try {
      const snap = JSON.stringify({
        mode: state.mode,
        cropBoxes: state.cropBoxes,
        selectedCropId: state.selectedCropId,
        selectedCropIds: state.selectedCropIds,
        parts: state.parts.map(({ img, ...rest }) => rest),
        selectedPartId: state.selectedPartId,
        sockets: state.sockets.map(({ img, ...rest }) => rest),
        selectedSocketId: state.selectedSocketId,
        activePose: state.activePose,
        directions: state.directions,
      });
      if (runtime.undoStack[runtime.undoStack.length - 1] === snap) return;
      runtime.undoStack.push(snap);
      if (runtime.undoStack.length > 30) runtime.undoStack.shift();
    } catch (e) {
      console.warn("Undo snapshot failed:", e);
    }
  }

  function deleteSelectedItem() {
    if (state.mode === "slice") {
      const idsToDelete =
        state.selectedCropIds.length > 0
          ? state.selectedCropIds
          : state.selectedCropId
            ? [state.selectedCropId]
            : [];
      if (idsToDelete.length === 0) {
        showToast("กรุณาเลือกกรอบตัดที่ต้องการลบก่อน");
        return;
      }
      pushUndoSnapshot();
      const delSet = new Set(idsToDelete);
      state.cropBoxes = state.cropBoxes.filter((b) => !delSet.has(b.id));
      state.selectedCropIds = [];
      state.selectedCropId = state.cropBoxes[0]?.id || null;
      updateInspectorUI();
      renderCropGallery();
      renderPoseSetsUI();
      scheduleSaveDraft();
      showToast(`ลบ ${idsToDelete.length} กรอบแล้ว`);
      return;
    }

    // Rig & Animate View: delete based on what was last selected (socket vs part)
    if (runtime.lastSelectedType === "socket" && state.selectedSocketId) {
      const sock = state.sockets.find((s) => s.id === state.selectedSocketId);
      if (sock) {
        pushUndoSnapshot();
        state.sockets = state.sockets.filter((s) => s.id !== state.selectedSocketId);
        state.selectedSocketId = state.sockets[0]?.id || null;
        runtime.lastSelectedType = state.selectedPartId ? "part" : null;
        renderSocketsUI();
        scheduleSaveDraft();
        showToast(`ลบ Equipment / Socket "${sock.name}" แล้ว`);
        return;
      }
    }

    if (state.selectedPartId) {
      const part = state.parts.find((p) => p.id === state.selectedPartId);
      if (part) {
        pushUndoSnapshot();
        state.parts = state.parts.filter((p) => p.id !== state.selectedPartId);
        for (const p of state.parts) {
          if (p.parentId === state.selectedPartId) p.parentId = null;
        }
        const remaining = getActivePoseParts();
        state.selectedPartId = remaining[0]?.id || null;
        refreshAllUI();
        scheduleSaveDraft();
        showToast(`ลบชิ้นส่วน "${part.name}" แล้ว`);
        return;
      }
    }

    if (state.selectedSocketId) {
      const sock = state.sockets.find((s) => s.id === state.selectedSocketId);
      if (sock) {
        pushUndoSnapshot();
        state.sockets = state.sockets.filter((s) => s.id !== state.selectedSocketId);
        state.selectedSocketId = state.sockets[0]?.id || null;
        renderSocketsUI();
        scheduleSaveDraft();
        showToast(`ลบ Equipment / Socket "${sock.name}" แล้ว`);
        return;
      }
    }

    showToast("กรุณาเลือกชิ้นส่วนหรือ Equipment ที่ต้องการลบก่อน");
  }

  async function performUndo() {
    if (runtime.undoStack.length === 0) {
      showToast("ไม่มีรายการให้ Undo แล้ว");
      return;
    }
    const raw = runtime.undoStack.pop();
    const snap = JSON.parse(raw);
    state.cropBoxes = snap.cropBoxes || [];
    state.selectedCropId = snap.selectedCropId || null;
    state.selectedCropIds = snap.selectedCropIds || [];
    state.activePose = snap.activePose || state.activePose;
    state.directions = snap.directions || state.directions;
    state.selectedPartId = snap.selectedPartId || null;
    state.selectedSocketId = snap.selectedSocketId || null;

    state.parts = await Promise.all(
      (snap.parts || []).map(async (p) => ({
        ...p,
        img: p.dataUrl ? await loadImageFromUrl(p.dataUrl) : null,
      }))
    );
    state.sockets = await Promise.all(
      (snap.sockets || []).map(async (s) => ({
        ...s,
        img: s.dataUrl ? await loadImageFromUrl(s.dataUrl) : null,
      }))
    );

    refreshAllUI();
    scheduleSaveDraft();
    showToast("↶ ย้อนกลับ (Undo) สำเร็จ");
  }

  // =========================================================
  // SESSION STORAGE AUTO-DRAFT (TEMPORARY)
  // =========================================================
  // =========================================================
  // NAMED FULL-SETTINGS PRESETS (LOCAL STORAGE)
  // =========================================================
  function loadSavedPresets() {
    try {
      const raw = localStorage.getItem(PRESETS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function savePresetsList(list) {
    try {
      localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(list));
    } catch (e) {
      showToast("บันทึก Preset ไม่สำเร็จ (พื้นที่เต็ม)");
    }
  }

  function renderPresetDropdown(selectedName = "") {
    if (!el.presetSelect) return;
    const list = loadSavedPresets();
    el.presetSelect.innerHTML = `<option value="">-- Preset (${list.length}) --</option>`;
    for (const pr of list) {
      const opt = document.createElement("option");
      opt.value = pr.name;
      opt.textContent = pr.name;
      if (pr.name === selectedName) opt.selected = true;
      el.presetSelect.appendChild(opt);
    }
  }

  function buildFullSettingsPreset(presetName) {
    return {
      name: presetName,
      savedAt: new Date().toISOString(),
      slicer: {
        rows: el.sliceRows.value,
        cols: el.sliceCols.value,
        rowLabels: el.rowLabelsInput.value,
        colLabels: el.colLabelsInput.value,
        padding: el.slicePadding.value,
        alphaThreshold: el.alphaThreshold.value,
        includeText: !!(el.chkIncludeText && el.chkIncludeText.checked),
      },
      cropBoxes: state.cropBoxes.map((b) => ({ ...b })),
      directionMode: state.directionMode,
      directions: JSON.parse(JSON.stringify(state.directions)),
      view: { ...state.view },
      anim: {
        preset: state.anim.preset,
        speed: state.anim.speed,
        zoom: state.anim.zoom,
        snapToGround: state.anim.snapToGround,
      },
      face: {
        blinkEnabled: state.face.blinkEnabled,
        blinkInterval: state.face.blinkInterval,
        eyeOffsetX: state.face.eyeOffsetX,
        eyeOffsetY: state.face.eyeOffsetY,
        eyeScale: state.face.eyeScale,
        eyeZ: state.face.eyeZ,
        mouthMode: state.face.mouthMode,
        mouthOffsetX: state.face.mouthOffsetX,
        mouthOffsetY: state.face.mouthOffsetY,
        mouthScale: state.face.mouthScale,
        mouthZ: state.face.mouthZ,
      },
      rigTemplates: state.parts.map((p) => {
        const parent = state.parts.find((cand) => cand.id === p.parentId);
        return {
          pose: p.pose,
          name: p.name,
          parentName: parent ? parent.name : null,
          pivotX: p.pivotX,
          pivotY: p.pivotY,
          posX: p.posX,
          posY: p.posY,
          rotation: p.rotation,
          zIndex: p.zIndex,
          flipX: p.flipX,
          flipY: p.flipY,
        };
      }),
      socketTemplates: state.sockets.map((s) => {
        const parent = state.parts.find((cand) => cand.id === s.parentId);
        return {
          name: s.name,
          category: s.category || "Weapon",
          parentName: parent ? parent.name : null,
          offsetX: s.offsetX,
          offsetY: s.offsetY,
          rotation: s.rotation,
          scale: s.scale,
          zOffset: s.zOffset,
          flipX: s.flipX,
        };
      }),
    };
  }

  function applyFullSettingsPreset(pr) {
    if (!pr) return;
    pushUndoSnapshot();

    if (pr.slicer) {
      el.sliceRows.value = pr.slicer.rows;
      el.sliceCols.value = pr.slicer.cols;
      el.rowLabelsInput.value = pr.slicer.rowLabels;
      el.colLabelsInput.value = pr.slicer.colLabels;
      el.slicePadding.value = pr.slicer.padding;
      el.alphaThreshold.value = pr.slicer.alphaThreshold;
      if (el.chkIncludeText) el.chkIncludeText.checked = !!pr.slicer.includeText;
    }

    if (Array.isArray(pr.cropBoxes) && pr.cropBoxes.length > 0) {
      state.cropBoxes = pr.cropBoxes.map((b) => ({ ...b, id: uid("crop") }));
      state.selectedCropId = state.cropBoxes[0]?.id || null;
      state.selectedCropIds = [];
    }

    if (pr.directionMode) state.directionMode = pr.directionMode;
    if (pr.directions) state.directions = JSON.parse(JSON.stringify(pr.directions));

    if (pr.view) {
      state.view = { ...state.view, ...pr.view };
      el.chkShowBones.checked = state.view.showBones;
      el.chkShowPivots.checked = state.view.showPivots;
      el.chkShowSockets.checked = state.view.showSockets;
      el.chkShowGrid.checked = state.view.showGrid;
      if (el.chkShowCropCenter) el.chkShowCropCenter.checked = state.view.showCropCenter;
      if (el.chkSnapPixels) el.chkSnapPixels.checked = state.view.snapToPixels;
      if (el.chkShowRigGuides) el.chkShowRigGuides.checked = state.view.showRigGuides;
    }

    if (pr.anim) {
      state.anim.preset = pr.anim.preset || "idle";
      state.anim.speed = pr.anim.speed || 1.0;
      state.anim.zoom = pr.anim.zoom || 1.05;
      state.anim.snapToGround = pr.anim.snapToGround !== false;
      el.animSpeed.value = state.anim.speed;
      el.animSpeedVal.textContent = `${state.anim.speed.toFixed(1)}x`;
      el.animZoomLabel.textContent = `${Math.round(state.anim.zoom * 100)}%`;
      if (el.chkAnimSnapGround) el.chkAnimSnapGround.checked = state.anim.snapToGround;
      document.querySelectorAll(".anim-btn").forEach((b) => {
        b.classList.toggle("active", b.dataset.anim === state.anim.preset);
      });
    }

    if (pr.face) {
      state.face = { ...state.face, ...pr.face };
      if (el.chkBlinkEnabled) el.chkBlinkEnabled.checked = !!state.face.blinkEnabled;
      if (el.eyeOffX) el.eyeOffX.value = state.face.eyeOffsetX;
      if (el.eyeOffY) el.eyeOffY.value = state.face.eyeOffsetY;
      if (el.eyeScale) el.eyeScale.value = state.face.eyeScale;
      if (el.eyeInterval) el.eyeInterval.value = state.face.blinkInterval;
      if (el.mouthModeSelect) el.mouthModeSelect.value = state.face.mouthMode;
      if (el.mouthOffX) el.mouthOffX.value = state.face.mouthOffsetX;
      if (el.mouthOffY) el.mouthOffY.value = state.face.mouthOffsetY;
      if (el.mouthScale) el.mouthScale.value = state.face.mouthScale;
      if (el.mouthZ) el.mouthZ.value = state.face.mouthZ;
    }

    // Apply Rig templates to any currently loaded parts
    if (Array.isArray(pr.rigTemplates) && state.parts.length > 0) {
      for (const p of state.parts) {
        const tmpl =
          pr.rigTemplates.find(
            (t) => t.pose === p.pose && t.name.toUpperCase() === p.name.toUpperCase()
          ) || pr.rigTemplates.find((t) => t.name.toUpperCase() === p.name.toUpperCase());
        if (!tmpl) continue;
        p.pivotX = tmpl.pivotX;
        p.pivotY = tmpl.pivotY;
        p.posX = tmpl.posX;
        p.posY = tmpl.posY;
        p.rotation = tmpl.rotation;
        p.zIndex = tmpl.zIndex;
        p.flipX = tmpl.flipX;
        p.flipY = tmpl.flipY;
      }
      for (const p of state.parts) {
        const tmpl =
          pr.rigTemplates.find(
            (t) => t.pose === p.pose && t.name.toUpperCase() === p.name.toUpperCase()
          ) || pr.rigTemplates.find((t) => t.name.toUpperCase() === p.name.toUpperCase());
        if (!tmpl) continue;
        if (!tmpl.parentName) {
          p.parentId = null;
        } else {
          const poseParts = state.parts.filter((x) => x.pose === p.pose);
          const parentPart = poseParts.find(
            (cand) => cand.name.toUpperCase() === tmpl.parentName.toUpperCase()
          );
          p.parentId = parentPart ? parentPart.id : null;
        }
      }
    }

    // Apply Socket templates
    if (Array.isArray(pr.socketTemplates) && pr.socketTemplates.length > 0 && state.parts.length > 0) {
      const poseParts = getActivePoseParts();
      for (const st of pr.socketTemplates) {
        const parentPart = st.parentName
          ? poseParts.find((p) => p.name.toUpperCase() === st.parentName.toUpperCase())
          : poseParts[0];
        const existing = state.sockets.find((s) => s.name.toUpperCase() === st.name.toUpperCase());
        if (existing) {
          existing.category = st.category;
          existing.parentId = parentPart ? parentPart.id : existing.parentId;
          existing.offsetX = st.offsetX;
          existing.offsetY = st.offsetY;
          existing.rotation = st.rotation;
          existing.scale = st.scale;
          existing.zOffset = st.zOffset;
          existing.flipX = st.flipX;
        } else if (parentPart) {
          state.sockets.push({
            id: uid("sock"),
            name: st.name,
            category: st.category,
            parentId: parentPart.id,
            offsetX: st.offsetX,
            offsetY: st.offsetY,
            rotation: st.rotation,
            scale: st.scale,
            zOffset: st.zOffset,
            flipX: st.flipX,
            dataUrl: null,
            img: null,
          });
        }
      }
    }

    refreshAllUI();
    scheduleSaveDraft();
    showToast(`นำ Preset "${pr.name}" มาใช้งานเรียบร้อย!`);
  }

  function scheduleSaveDraft() {
    el.draftStatusText.textContent = "Saving Draft...";
    clearTimeout(runtime.saveTimer);
    runtime.saveTimer = setTimeout(saveDraftNow, 250);
  }

  function saveDraftNow() {
    try {
      const payload = {
        projectName: state.projectName,
        mode: state.mode,
        sheetDataUrl: state.sheetDataUrl,
        cropBoxes: state.cropBoxes,
        parts: state.parts.map(({ img, ...rest }) => rest),
        sockets: state.sockets.map(({ img, ...rest }) => rest),
        face: {
          ...state.face,
          eyeOpenImg: undefined,
          eyeClosedImg: undefined,
          mouthClosedImg: undefined,
          mouthHalfImg: undefined,
          mouthOpenImg: undefined,
        },
        activePose: state.activePose,
        directionMode: state.directionMode,
        activeDirection: state.activeDirection,
        directions: state.directions,
      };
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(payload));
      el.draftStatusText.textContent = "Auto-Draft Saved (Session Only)";
    } catch (err) {
      console.warn("SessionStorage quota warning:", err);
      el.draftStatusText.textContent = "Draft Too Large for SessionStorage";
    }
  }

  async function loadDraft() {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return;
    try {
      const data = JSON.parse(raw);
      await applySerializedProject(data, false);
      showToast("กู้คืนข้อมูล Auto-Draft ล่าสุดจาก Session เรียบร้อยแล้ว");
    } catch (e) {
      console.warn("Failed to restore draft:", e);
    }
  }

  window.addEventListener("beforeunload", (e) => {
    if (state.parts.length > 0 || state.sheetDataUrl) {
      e.preventDefault();
      e.returnValue = "";
    }
  });

  // =========================================================
  // SAMPLE SPRITE SHEET & DEMO EQUIPMENT GENERATOR
  // =========================================================
  function generateSampleSpriteSheet() {
    const cols = 7;
    const rows = 5;
    const cw = 96;
    const ch = 96;
    const c = document.createElement("canvas");
    c.width = cols * cw;
    c.height = rows * ch;
    const g = c.getContext("2d");

    const poses = ["STAND", "RUN", "JUMP", "CROUCH", "SLIDE"];
    const parts = ["HEAD", "BODY", "L. ARM", "RIGHT ARM", "LEFT LEG", "RIGHT LEG", "TAIL"];

    const colors = {
      HEAD: "#fbbf24",
      BODY: "#3b82f6",
      "L. ARM": "#60a5fa",
      "RIGHT ARM": "#2563eb",
      "LEFT LEG": "#10b981",
      "RIGHT LEG": "#059669",
      TAIL: "#f97316",
    };

    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const cx = col * cw + cw / 2;
        const cy = r * ch + ch / 2;
        const part = parts[col];
        const pose = poses[r];
        g.save();
        g.translate(cx, cy);
        if (pose === "RUN") g.rotate(0.12);
        if (pose === "CROUCH") g.scale(1.05, 0.85);
        if (pose === "SLIDE") g.rotate(-0.25);

        g.fillStyle = colors[part];
        g.strokeStyle = "#0f172a";
        g.lineWidth = 3;

        if (part === "HEAD") {
          g.beginPath();
          g.arc(0, 0, 22, 0, Math.PI * 2);
          g.fill();
          g.stroke();
          // Eyes + visor
          g.fillStyle = "#0f172a";
          g.fillRect(4, -6, 12, 6);
          g.fillStyle = "#38bdf8";
          g.fillRect(6, -5, 8, 4);
        } else if (part === "BODY") {
          g.beginPath();
          g.roundRect(-18, -24, 36, 48, 8);
          g.fill();
          g.stroke();
          g.fillStyle = "#93c5fd";
          g.fillRect(-8, -14, 16, 12);
        } else if (part.includes("ARM")) {
          g.beginPath();
          g.roundRect(-9, -22, 18, 44, 7);
          g.fill();
          g.stroke();
          g.fillStyle = "#fde68a";
          g.beginPath();
          g.arc(0, 18, 7, 0, Math.PI * 2);
          g.fill();
        } else if (part.includes("LEG")) {
          g.beginPath();
          g.roundRect(-10, -24, 20, 46, 7);
          g.fill();
          g.stroke();
          g.fillStyle = "#334155";
          g.fillRect(-10, 14, 24, 10);
        } else if (part === "TAIL") {
          g.beginPath();
          g.moveTo(-22, 4);
          g.quadraticCurveTo(0, -18, 26, -6);
          g.quadraticCurveTo(10, 12, -22, 12);
          g.closePath();
          g.fill();
          g.stroke();
        }
        g.restore();
      }
    }
    return c.toDataURL("image/png");
  }

  function generateDemoSword() {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    const g = c.getContext("2d");
    g.translate(32, 32);
    g.rotate(-Math.PI / 4);
    // Blade
    g.fillStyle = "#e2e8f0";
    g.strokeStyle = "#334155";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-4, 6);
    g.lineTo(-4, -26);
    g.lineTo(0, -32);
    g.lineTo(4, -26);
    g.lineTo(4, 6);
    g.closePath();
    g.fill();
    g.stroke();
    // Guard
    g.fillStyle = "#f59e0b";
    g.fillRect(-11, 4, 22, 5);
    // Grip
    g.fillStyle = "#78350f";
    g.fillRect(-3, 9, 6, 14);
    return c.toDataURL("image/png");
  }

  function generateDemoEyes() {
    const makeEye = (closed) => {
      const c = document.createElement("canvas");
      c.width = 28;
      c.height = 16;
      const g = c.getContext("2d");
      if (closed) {
        g.strokeStyle = "#0f172a";
        g.lineWidth = 3;
        g.lineCap = "round";
        g.beginPath();
        g.moveTo(4, 9);
        g.quadraticCurveTo(14, 13, 24, 9);
        g.stroke();
      } else {
        g.fillStyle = "#ffffff";
        g.strokeStyle = "#0f172a";
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(14, 8, 10, 6, 0, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.fillStyle = "#0f172a";
        g.beginPath();
        g.arc(16, 8, 3.5, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#ffffff";
        g.beginPath();
        g.arc(17, 6.5, 1.3, 0, Math.PI * 2);
        g.fill();
      }
      return c.toDataURL("image/png");
    };
    return { open: makeEye(false), closed: makeEye(true) };
  }

  function generateDemoMouths() {
    const makeMouth = (mode) => {
      const c = document.createElement("canvas");
      c.width = 24;
      c.height = 16;
      const g = c.getContext("2d");
      g.strokeStyle = "#0f172a";
      g.lineWidth = 2;
      g.lineCap = "round";
      if (mode === "closed") {
        g.beginPath();
        g.moveTo(5, 8);
        g.quadraticCurveTo(12, 11, 19, 8);
        g.stroke();
      } else if (mode === "half") {
        g.fillStyle = "#991b1b";
        g.beginPath();
        g.ellipse(12, 8, 6, 3.5, 0, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      } else {
        g.fillStyle = "#991b1b";
        g.beginPath();
        g.ellipse(12, 8, 7, 6, 0, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.fillStyle = "#f87171";
        g.beginPath();
        g.ellipse(12, 11, 4, 2, 0, 0, Math.PI * 2);
        g.fill();
      }
      return c.toDataURL("image/png");
    };
    return {
      closed: makeMouth("closed"),
      half: makeMouth("half"),
      open: makeMouth("open"),
    };
  }

  function generateDemoHat() {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 48;
    const g = c.getContext("2d");
    g.fillStyle = "#dc2626";
    g.strokeStyle = "#1e293b";
    g.lineWidth = 2.5;
    g.beginPath();
    g.roundRect(14, 10, 36, 24, 8);
    g.fill();
    g.stroke();
    g.fillStyle = "#fbbf24";
    g.fillRect(14, 26, 36, 5);
    g.fillStyle = "#991b1b";
    g.beginPath();
    g.roundRect(6, 31, 52, 8, 4);
    g.fill();
    g.stroke();
    return c.toDataURL("image/png");
  }

  // =========================================================
  // SPRITE SHEET LOADING & SLICING
  // =========================================================
  async function loadSpriteSheetFromDataUrl(dataUrl) {
    const img = await loadImageFromUrl(dataUrl);
    state.sheetDataUrl = dataUrl;
    state.sheetImg = img;
    buildSheetPixelCache();
    el.sheetInfo.textContent = `ขนาดภาพ: ${img.width} × ${img.height} px (โหลดตรง ไม่ลบพื้นหลัง)`;
    el.canvasHint.style.display = "none";
    createStandStarterBoxes();
    renderCropGallery();
    renderPoseSetsUI();
    fitCanvasToContent();
    scheduleSaveDraft();
  }

  function buildSheetPixelCache() {
    if (!state.sheetImg) {
      runtime.sheetPixelCache = null;
      return;
    }
    const threshold = Math.max(1, parseInt(el.alphaThreshold.value, 10) || 10);
    const off = document.createElement("canvas");
    off.width = state.sheetImg.width;
    off.height = state.sheetImg.height;
    const octx = off.getContext("2d");
    octx.drawImage(state.sheetImg, 0, 0);
    const w = off.width;
    const h = off.height;
    const data = octx.getImageData(0, 0, w, h).data;
    const visited = new Uint8Array(w * h);
    const islands = [];

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const startIdx = y * w + x;
        if (visited[startIdx] || data[startIdx * 4 + 3] < threshold) continue;
        const queue = [startIdx];
        visited[startIdx] = 1;
        let minX = x, maxX = x, minY = y, maxY = y, count = 0;
        while (queue.length > 0) {
          const curr = queue.pop();
          const cx = curr % w;
          const cy = (curr - cx) / w;
          count++;
          if (cx < minX) minX = cx;
          if (cx > maxX) maxX = cx;
          if (cy < minY) minY = cy;
          if (cy > maxY) maxY = cy;
          const neighbors = [
            cx > 0 ? curr - 1 : -1,
            cx < w - 1 ? curr + 1 : -1,
            cy > 0 ? curr - w : -1,
            cy < h - 1 ? curr + w : -1,
          ];
          for (const n of neighbors) {
            if (n >= 0 && !visited[n] && data[n * 4 + 3] >= threshold) {
              visited[n] = 1;
              queue.push(n);
            }
          }
        }
        if (count >= 9) {
          islands.push({
            minX,
            minY,
            maxX: maxX + 1,
            maxY: maxY + 1,
            cx: Math.round((minX + maxX + 1) / 2),
            cy: Math.round((minY + maxY + 1) / 2),
          });
        }
      }
    }
    runtime.sheetPixelCache = { width: w, height: h, data, islands };
  }

  function getSnapCandidates(excludeBoxId) {
    const xs = [0];
    const ys = [0];
    if (state.sheetImg) {
      xs.push(state.sheetImg.width);
      ys.push(state.sheetImg.height);
    }
    if (runtime.sheetPixelCache) {
      for (const isl of runtime.sheetPixelCache.islands) {
        xs.push(isl.minX, isl.maxX, isl.cx);
        ys.push(isl.minY, isl.maxY, isl.cy);
      }
    }
    for (const b of state.cropBoxes) {
      if (b.id === excludeBoxId) continue;
      xs.push(b.x, b.x + b.w, Math.round(b.x + b.w / 2));
      ys.push(b.y, b.y + b.h, Math.round(b.y + b.h / 2));
    }
    return { xs, ys };
  }

  function findNearestSnap(value, candidates, tol) {
    let best = value;
    let bestDist = tol;
    let matched = null;
    for (const c of candidates) {
      const dist = Math.abs(value - c);
      if (dist <= bestDist) {
        bestDist = dist;
        best = c;
        matched = c;
      }
    }
    return { value: best, matched };
  }

  function centerCropBoxOnPixels(box) {
    if (!state.sheetImg || !box) return false;
    if (!runtime.sheetPixelCache) buildSheetPixelCache();
    const cache = runtime.sheetPixelCache;
    if (!cache) return false;
    const threshold = Math.max(1, parseInt(el.alphaThreshold.value, 10) || 10);

    const x0 = Math.max(0, Math.floor(box.x));
    const y0 = Math.max(0, Math.floor(box.y));
    const x1 = Math.min(cache.width, Math.ceil(box.x + box.w));
    const y1 = Math.min(cache.height, Math.ceil(box.y + box.h));

    let minX = x1, minY = y1, maxX = -1, maxY = -1;
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        const idx = (py * cache.width + px) * 4;
        if (cache.data[idx + 3] >= threshold) {
          if (px < minX) minX = px;
          if (px > maxX) maxX = px;
          if (py < minY) minY = py;
          if (py > maxY) maxY = py;
        }
      }
    }
    if (maxX >= minX && maxY >= minY) {
      const pixelCx = (minX + maxX + 1) / 2;
      const pixelCy = (minY + maxY + 1) / 2;
      box.x = Math.round(pixelCx - box.w / 2);
      box.y = Math.round(pixelCy - box.h / 2);
      return true;
    }
    return false;
  }

  function snapSingleCropBoxToPixels(box) {
    if (!state.sheetImg || !box) return false;
    if (!runtime.sheetPixelCache) buildSheetPixelCache();
    const cache = runtime.sheetPixelCache;
    if (!cache) return false;
    const threshold = Math.max(1, parseInt(el.alphaThreshold.value, 10) || 10);

    const x0 = Math.max(0, Math.floor(box.x));
    const y0 = Math.max(0, Math.floor(box.y));
    const x1 = Math.min(cache.width, Math.ceil(box.x + box.w));
    const y1 = Math.min(cache.height, Math.ceil(box.y + box.h));

    let minX = x1, minY = y1, maxX = -1, maxY = -1;
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        const idx = (py * cache.width + px) * 4;
        if (cache.data[idx + 3] >= threshold) {
          if (px < minX) minX = px;
          if (px > maxX) maxX = px;
          if (py < minY) minY = py;
          if (py > maxY) maxY = py;
        }
      }
    }
    if (maxX >= minX && maxY >= minY) {
      box.x = Math.max(0, minX - 1);
      box.y = Math.max(0, minY - 1);
      box.w = Math.min(cache.width - box.x, maxX - minX + 3);
      box.h = Math.min(cache.height - box.y, maxY - minY + 3);
      return true;
    }
    return false;
  }

  function handleSheetFile(file) {
    if (!file || !file.type.startsWith("image/")) {
      showToast("กรุณาเลือกไฟล์รูปภาพ (PNG, JPG, WEBP)");
      return;
    }
    const reader = new FileReader();
    reader.onload = async (e) => {
      await loadSpriteSheetFromDataUrl(e.target.result);
      showToast("อัปโหลด Sprite Sheet สำเร็จ!");
    };
    reader.readAsDataURL(file);
  }

  function parseLabels(str, count, prefix) {
    const arr = str.split(",").map((s) => s.trim()).filter(Boolean);
    const out = [];
    for (let i = 0; i < count; i++) {
      out.push(arr[i] || `${prefix}_${i + 1}`);
    }
    return out;
  }

  function createStandStarterBoxes() {
    if (!state.sheetImg) {
      showToast("กรุณาอัปโหลดภาพ Sprite Sheet ก่อน");
      return;
    }
    const rows = Math.max(1, parseInt(el.sliceRows.value, 10) || 5);
    const cols = Math.max(1, parseInt(el.sliceCols.value, 10) || 7);
    const pad = Math.max(0, parseInt(el.slicePadding.value, 10) || 0);
    const rowLabels = parseLabels(el.rowLabelsInput.value, rows, "POSE");
    const colLabels = parseLabels(el.colLabelsInput.value, cols, "PART");
    const firstPose = rowLabels[0] || "STAND";

    const cellW = state.sheetImg.width / cols;
    const cellH = state.sheetImg.height / rows;
    const boxes = [];

    for (let c = 0; c < cols; c++) {
      boxes.push({
        id: uid("crop"),
        pose: firstPose,
        partName: colLabels[c],
        x: Math.round(c * cellW + pad),
        y: Math.round(pad),
        w: Math.max(4, Math.round(cellW - pad * 2)),
        h: Math.max(4, Math.round(cellH - pad * 2)),
      });
    }

    state.cropBoxes = boxes;
    state.selectedCropId = boxes[0]?.id || null;
    updateInspectorUI();
    renderCropGallery();
    renderPoseSetsUI();
    renderAll();
    scheduleSaveDraft();
  }

  function duplicatePoseSet(sourcePose) {
    const rowBoxes = state.cropBoxes.filter((b) => b.pose === sourcePose);
    if (rowBoxes.length === 0) return;

    const rows = Math.max(1, parseInt(el.sliceRows.value, 10) || 5);
    const rowLabels = parseLabels(el.rowLabelsInput.value, rows, "POSE");
    const existingPoses = new Set(state.cropBoxes.map((b) => b.pose));
    const nextPose = rowLabels.find((p) => !existingPoses.has(p)) || `${sourcePose}_COPY`;

    const maxH = Math.max(...rowBoxes.map((b) => b.h));
    const shiftY = state.sheetImg
      ? Math.round(state.sheetImg.height / rows)
      : maxH + 12;

    const newBoxes = rowBoxes.map((b) => ({
      id: uid("crop"),
      pose: nextPose,
      partName: b.partName,
      x: b.x,
      y: b.y + shiftY,
      w: b.w,
      h: b.h,
    }));

    state.cropBoxes.push(...newBoxes);
    state.selectedCropId = newBoxes[0]?.id || null;
    updateInspectorUI();
    renderCropGallery();
    renderPoseSetsUI();
    scheduleSaveDraft();
    showToast(`ก๊อปปี้ชุด "${sourcePose}" เป็น "${nextPose}" (${newBoxes.length} ชิ้น) แล้ว! ลากแถบ 🖐️ เพื่อย้ายทั้งชุดได้เลย`);
  }

  function renderPoseSetsUI() {
    if (!el.poseSetsList) return;
    const poses = [...new Set(state.cropBoxes.map((b) => b.pose))];
    el.poseSetsList.innerHTML = "";
    if (poses.length === 0) {
      el.poseSetsList.innerHTML = `<div class="empty-msg">ยังไม่มีชุดกรอบ</div>`;
      return;
    }

    const rows = Math.max(1, parseInt(el.sliceRows.value, 10) || 5);
    const rowLabels = parseLabels(el.rowLabelsInput.value, rows, "POSE");

    for (const pose of poses) {
      const count = state.cropBoxes.filter((b) => b.pose === pose).length;
      const row = document.createElement("div");
      row.className = "pose-set-row";

      const sel = document.createElement("select");
      const opts = [...new Set([...rowLabels, pose])];
      for (const pName of opts) {
        const opt = document.createElement("option");
        opt.value = pName;
        opt.textContent = `${pName} (${count})`;
        if (pName === pose) opt.selected = true;
        sel.appendChild(opt);
      }
      sel.addEventListener("change", () => {
        const newPose = sel.value;
        for (const b of state.cropBoxes) {
          if (b.pose === pose) b.pose = newPose;
        }
        updateInspectorUI();
        renderCropGallery();
        renderPoseSetsUI();
        scheduleSaveDraft();
      });

      const btns = document.createElement("div");
      btns.className = "layer-btns";

      const dupBtn = document.createElement("button");
      dupBtn.className = "btn btn-accent btn-xs";
      dupBtn.textContent = "📋 ก๊อปปี้";
      dupBtn.title = "ก๊อปปี้ชุดกรอบนี้ไปเป็นท่าใหม่";
      dupBtn.onclick = () => duplicatePoseSet(pose);

      const delBtn = document.createElement("button");
      delBtn.className = "btn btn-danger btn-xs";
      delBtn.textContent = "✕";
      delBtn.title = "ลบชุดกรอบท่านี้";
      delBtn.onclick = () => {
        state.cropBoxes = state.cropBoxes.filter((b) => b.pose !== pose);
        state.selectedCropId = state.cropBoxes[0]?.id || null;
        updateInspectorUI();
        renderCropGallery();
        renderPoseSetsUI();
        scheduleSaveDraft();
      };

      btns.appendChild(dupBtn);
      btns.appendChild(delBtn);
      row.appendChild(sel);
      row.appendChild(btns);
      el.poseSetsList.appendChild(row);
    }
  }

  function getPoseGroupHandles() {
    const groups = new Map();
    for (const b of state.cropBoxes) {
      if (!groups.has(b.pose)) {
        groups.set(b.pose, { pose: b.pose, minX: b.x, minY: b.y, count: 0 });
      }
      const g = groups.get(b.pose);
      g.minX = Math.min(g.minX, b.x);
      g.minY = Math.min(g.minY, b.y);
      g.count++;
    }
    const handles = [];
    const h = 18 / state.view.zoom;
    const w = 96 / state.view.zoom;
    for (const g of groups.values()) {
      handles.push({
        pose: g.pose,
        count: g.count,
        x: g.minX,
        y: g.minY - h - 4 / state.view.zoom,
        w,
        h,
      });
    }
    return handles;
  }

  function generateGridCropBoxes() {
    if (!state.sheetImg) {
      showToast("กรุณาอัปโหลดภาพ Sprite Sheet ก่อน");
      return;
    }
    const rows = Math.max(1, parseInt(el.sliceRows.value, 10) || 1);
    const cols = Math.max(1, parseInt(el.sliceCols.value, 10) || 1);
    const pad = Math.max(0, parseInt(el.slicePadding.value, 10) || 0);
    const rowLabels = parseLabels(el.rowLabelsInput.value, rows, "POSE");
    const colLabels = parseLabels(el.colLabelsInput.value, cols, "PART");

    const cellW = state.sheetImg.width / cols;
    const cellH = state.sheetImg.height / rows;
    const boxes = [];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        boxes.push({
          id: uid("crop"),
          pose: rowLabels[r],
          partName: colLabels[c],
          x: Math.round(c * cellW + pad),
          y: Math.round(r * cellH + pad),
          w: Math.max(4, Math.round(cellW - pad * 2)),
          h: Math.max(4, Math.round(cellH - pad * 2)),
        });
      }
    }
    state.cropBoxes = boxes;
    state.selectedCropId = boxes[0]?.id || null;
    updateInspectorUI();
    renderAll();
    scheduleSaveDraft();
  }

  function autoFitCropBoxesToPixels() {
    if (!state.sheetImg || state.cropBoxes.length === 0) return;
    const threshold = Math.max(1, parseInt(el.alphaThreshold.value, 10) || 10);
    const off = document.createElement("canvas");
    off.width = state.sheetImg.width;
    off.height = state.sheetImg.height;
    const octx = off.getContext("2d");
    octx.drawImage(state.sheetImg, 0, 0);
    const imgData = octx.getImageData(0, 0, off.width, off.height);
    const data = imgData.data;

    let adjusted = 0;
    for (const box of state.cropBoxes) {
      const x0 = Math.max(0, Math.floor(box.x));
      const y0 = Math.max(0, Math.floor(box.y));
      const x1 = Math.min(off.width, Math.ceil(box.x + box.w));
      const y1 = Math.min(off.height, Math.ceil(box.y + box.h));

      let minX = x1, minY = y1, maxX = -1, maxY = -1;
      for (let py = y0; py < y1; py++) {
        for (let px = x0; px < x1; px++) {
          const idx = (py * off.width + px) * 4;
          if (data[idx + 3] >= threshold) {
            if (px < minX) minX = px;
            if (px > maxX) maxX = px;
            if (py < minY) minY = py;
            if (py > maxY) maxY = py;
          }
        }
      }
      if (maxX >= minX && maxY >= minY) {
        box.x = Math.max(0, minX - 2);
        box.y = Math.max(0, minY - 2);
        box.w = Math.min(off.width - box.x, maxX - minX + 5);
        box.h = Math.min(off.height - box.y, maxY - minY + 5);
        adjusted++;
      }
    }
    updateInspectorUI();
    renderAll();
    scheduleSaveDraft();
    showToast(`Auto-Fit Bounding Box ปรับกรอบอัตโนมัติ ${adjusted} ชิ้น`);
  }

  function detectPixelIslands() {
    if (!state.sheetImg) {
      showToast("กรุณาอัปโหลดภาพ Sprite Sheet ก่อน");
      return;
    }
    if (state.mode !== "slice") setMode("slice");
    const threshold = Math.max(1, parseInt(el.alphaThreshold.value, 10) || 10);
    const includeText = !!(el.chkIncludeText && el.chkIncludeText.checked);
    const off = document.createElement("canvas");
    off.width = state.sheetImg.width;
    off.height = state.sheetImg.height;
    const octx = off.getContext("2d");
    octx.drawImage(state.sheetImg, 0, 0);
    const w = off.width;
    const h = off.height;
    const data = octx.getImageData(0, 0, w, h).data;
    const visited = new Uint8Array(w * h);

    // Detect if image has opaque solid background (e.g. white/black JPG or non-transparent PNG)
    const tlA = data[3];
    const trA = data[(w - 1) * 4 + 3];
    const blA = data[((h - 1) * w) * 4 + 3];
    const hasOpaqueBg = tlA >= 250 && trA >= 250 && blA >= 250;
    const bgR = data[0], bgG = data[1], bgB = data[2];
    const bgTol = 28;

    const isForeground = (pxIdx) => {
      const o = pxIdx * 4;
      if (data[o + 3] < threshold) return false;
      if (hasOpaqueBg) {
        const dr = Math.abs(data[o] - bgR);
        const dg = Math.abs(data[o + 1] - bgG);
        const db = Math.abs(data[o + 2] - bgB);
        if (dr <= bgTol && dg <= bgTol && db <= bgTol) return false;
      }
      return true;
    };

    const reg = runtime.selectionRegion;
    const scanX0 = reg ? Math.max(0, Math.floor(reg.x)) : 0;
    const scanY0 = reg ? Math.max(0, Math.floor(reg.y)) : 0;
    const scanX1 = reg ? Math.min(w, Math.ceil(reg.x + reg.w)) : w;
    const scanY1 = reg ? Math.min(h, Math.ceil(reg.y + reg.h)) : h;

    const rawIslands = [];
    for (let y = scanY0; y < scanY1; y++) {
      for (let x = scanX0; x < scanX1; x++) {
        const startIdx = y * w + x;
        if (visited[startIdx] || !isForeground(startIdx)) continue;

        const queue = [startIdx];
        visited[startIdx] = 1;
        let minX = x, maxX = x, minY = y, maxY = y, count = 0;

        while (queue.length > 0) {
          const curr = queue.pop();
          const cx = curr % w;
          const cy = (curr - cx) / w;
          count++;
          if (cx < minX) minX = cx;
          if (cx > maxX) maxX = cx;
          if (cy < minY) minY = cy;
          if (cy > maxY) maxY = cy;

          const neighbors = [
            cx > scanX0 ? curr - 1 : -1,
            cx < scanX1 - 1 ? curr + 1 : -1,
            cy > scanY0 ? curr - w : -1,
            cy < scanY1 - 1 ? curr + w : -1,
          ];
          for (const n of neighbors) {
            if (n >= 0 && !visited[n] && isForeground(n)) {
              visited[n] = 1;
              queue.push(n);
            }
          }
        }

        if (count >= 12) {
          rawIslands.push({
            minX,
            minY,
            maxX,
            maxY,
            iw: maxX - minX + 1,
            ih: maxY - minY + 1,
            cy: (minY + maxY) / 2,
            count,
          });
        }
      }
    }

    let islands = rawIslands;
    if (!includeText && rawIslands.length > 0) {
      const sortedByCount = [...rawIslands].sort((a, b) => b.count - a.count);
      const maxArea = sortedByCount[0].count;
      const minArea = Math.max(36, Math.round(maxArea * 0.04));

      islands = rawIslands.filter(
        (isl) => isl.count >= minArea && (isl.iw >= 10 || isl.ih >= 10)
      );
      if (islands.length === 0) islands = rawIslands;
    }

    if (islands.length === 0) {
      showToast("ไม่พบกลุ่มพิกเซลชิ้นส่วน (ลองเปิด 'ตรวจจับตัวอักษรด้วย' หรือปรับ Alpha Threshold)");
      return;
    }

    // Group islands into rows (top to bottom) and sort each row strictly Left -> Right
    const heights = [...islands].map((i) => i.ih).sort((a, b) => a - b);
    const medianH = heights[Math.floor(heights.length / 2)] || 40;
    const rowTol = Math.max(18, medianH * 0.65);

    const byY = [...islands].sort((a, b) => a.cy - b.cy);
    const rowGroups = [];
    for (const isl of byY) {
      let targetRow = null;
      for (const rg of rowGroups) {
        const overlapsY = isl.minY <= rg.maxY && isl.maxY >= rg.minY;
        if (overlapsY && Math.abs(isl.cy - rg.avgCy) <= rowTol) {
          targetRow = rg;
          break;
        }
      }
      if (!targetRow) {
        rowGroups.push({
          items: [isl],
          avgCy: isl.cy,
          minY: isl.minY,
          maxY: isl.maxY,
        });
      } else {
        targetRow.items.push(isl);
        targetRow.minY = Math.min(targetRow.minY, isl.minY);
        targetRow.maxY = Math.max(targetRow.maxY, isl.maxY);
        targetRow.avgCy =
          targetRow.items.reduce((acc, it) => acc + it.cy, 0) / targetRow.items.length;
      }
    }

    const colLabels = parseLabels(el.colLabelsInput.value, 7, "PART");
    const rowLabels = parseLabels(el.rowLabelsInput.value, Math.max(5, rowGroups.length), "POSE");
    const boxes = [];

    rowGroups.forEach((rg, rIdx) => {
      // Sort strictly Left -> Right within each row
      rg.items.sort((a, b) => a.minX - b.minX);
      const poseName = rowLabels[rIdx] || `POSE_${rIdx + 1}`;
      rg.items.forEach((isl, cIdx) => {
        const partName = colLabels[cIdx] || `PART_${cIdx + 1}`;
        const bx = Math.max(0, isl.minX - 2);
        const by = Math.max(0, isl.minY - 2);
        boxes.push({
          id: uid("crop"),
          pose: poseName,
          partName,
          x: bx,
          y: by,
          w: Math.min(w - bx, isl.iw + 4),
          h: Math.min(h - by, isl.ih + 4),
        });
      });
    });

    pushUndoSnapshot();
    if (reg) {
      state.cropBoxes.push(...boxes);
      state.selectedCropIds = boxes.map((b) => b.id);
      state.selectedCropId = boxes[0]?.id || null;
      runtime.selectionRegion = null;
    } else {
      state.cropBoxes = boxes;
      state.selectedCropId = boxes[0]?.id || null;
      state.selectedCropIds = [];
    }
    updateInspectorUI();
    renderCropGallery();
    renderPoseSetsUI();
    renderAll();
    scheduleSaveDraft();
    showToast(`ตรวจจับชิ้นส่วนเรียงซ้าย→ขวา ${boxes.length} ชิ้น (${rowGroups.length} แถว)`);
    return boxes;
  }

  async function extractAllPartsFromCropBoxes() {
    if (!state.sheetImg) {
      showToast("กรุณาอัปโหลดภาพก่อน");
      return;
    }

    // Case 1: User dragged a marquee region over raw pixels (no boxes selected)
    if (runtime.selectionRegion && state.selectedCropIds.length === 0) {
      const created = detectPixelIslands();
      if (!created || created.length === 0) return;
      pushUndoSnapshot();
      for (const b of created) {
        await extractSingleCropBoxToRig(b);
      }
      setMode("rig");
      switchLeftTab("rig");
      fitCanvasToContent();
      refreshAllUI();
      showToast(`ตัดและส่งชิ้นส่วนจากพื้นที่ที่คลุมเลือก ${created.length} ชิ้นเข้า Rig แล้ว!`);
      return;
    }

    if (state.cropBoxes.length === 0) {
      showToast("กรุณาสร้างกรอบตัดหรือลากคลุมพื้นที่ที่จะตัดก่อน");
      return;
    }

    // Case 2: User selected a subset of crop boxes -> extract only selected boxes!
    if (state.selectedCropIds.length > 0 && state.selectedCropIds.length < state.cropBoxes.length) {
      const targets = state.cropBoxes.filter((b) => state.selectedCropIds.includes(b.id));
      pushUndoSnapshot();
      for (const b of targets) {
        await extractSingleCropBoxToRig(b);
      }
      setMode("rig");
      switchLeftTab("rig");
      fitCanvasToContent();
      refreshAllUI();
      showToast(`ตัดและส่งชิ้นส่วนที่เลือก ${targets.length} ชิ้นเข้า Rig แล้ว!`);
      return;
    }

    const extracted = [];
    let zCounter = 1;

    for (const box of state.cropBoxes) {
      if (box.inAnim === false) continue;
      const cw = Math.max(1, Math.round(box.w));
      const ch = Math.max(1, Math.round(box.h));
      const c = document.createElement("canvas");
      c.width = cw;
      c.height = ch;
      const g = c.getContext("2d");
      g.drawImage(state.sheetImg, box.x, box.y, box.w, box.h, 0, 0, cw, ch);

      // Check if completely empty transparent
      const px = g.getImageData(0, 0, cw, ch).data;
      let hasPixels = false;
      for (let i = 3; i < px.length; i += 4) {
        if (px[i] > 4) {
          hasPixels = true;
          break;
        }
      }
      if (!hasPixels) continue;

      const dataUrl = c.toDataURL("image/png");
      const img = await loadImageFromUrl(dataUrl);

      extracted.push({
        id: uid("part"),
        name: box.partName || "PART",
        pose: box.pose || "STAND",
        width: cw,
        height: ch,
        pivotX: Math.round(cw / 2),
        pivotY: Math.round(ch / 2),
        posX: 0,
        posY: 0,
        rotation: 0,
        zIndex: zCounter++,
        flipX: false,
        flipY: false,
        parentId: null,
        dataUrl,
        img,
      });
    }

    if (extracted.length === 0) {
      showToast("ไม่พบพิกเซลในกรอบตัดที่เลือก");
      return;
    }

    state.parts = extracted;
    const poses = [...new Set(extracted.map((p) => p.pose))];
    state.activePose = poses[0] || "STAND";

    autoGuessPivots();
    autoRigByTorso();

    setMode("rig");
    switchLeftTab("rig");
    fitCanvasToContent();
    refreshAllUI();
    scheduleSaveDraft();
    showToast(`ตัดและแยกชิ้นส่วนสำเร็จ ${extracted.length} ชิ้น! (Auto-Rigged แล้ว)`);
  }

  // =========================================================
  // SMART AUTO-DESIGN (OFFLINE SILHOUETTE) & GEMINI AI AUTO-DESIGN
  // =========================================================
  function analyzePartSilhouette(part) {
    if (!part?.img) return null;
    const w = part.width;
    const h = part.height;
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d");
    g.drawImage(part.img, 0, 0, w, h);
    const data = g.getImageData(0, 0, w, h).data;

    let minX = w, minY = h, maxX = -1, maxY = -1;
    let sumX = 0, sumY = 0, count = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] > 20) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          sumX += x;
          sumY += y;
          count++;
        }
      }
    }
    if (count === 0) return null;
    return {
      minX,
      minY,
      maxX: maxX + 1,
      maxY: maxY + 1,
      pw: maxX - minX + 1,
      ph: maxY - minY + 1,
      comX: Math.round(sumX / count),
      comY: Math.round(sumY / count),
    };
  }

  function smartAutoDesignRig() {
    const poseParts = getActivePoseParts();
    if (poseParts.length === 0) {
      showToast("ยังไม่มีชิ้นส่วนในโหมด Rig (กรุณา Slice ภาพก่อน)");
      return;
    }
    pushUndoSnapshot();

    const body =
      poseParts.find((p) => /BODY|TORSO/i.test(p.name)) || poseParts[0];
    const bodySil = analyzePartSilhouette(body) || {
      minX: 0, minY: 0, maxX: body.width, maxY: body.height,
      pw: body.width, ph: body.height,
      comX: Math.round(body.width / 2), comY: Math.round(body.height / 2),
    };

    body.parentId = null;
    body.pivotX = bodySil.comX;
    body.pivotY = bodySil.comY;
    body.posX = 0;
    body.posY = 0;
    body.rotation = 0;
    body.zIndex = 5;

    for (const p of poseParts) {
      if (p.id === body.id) continue;
      p.parentId = body.id;
      p.rotation = 0;
      const sil = analyzePartSilhouette(p) || {
        minX: 0, minY: 0, maxX: p.width, maxY: p.height,
        pw: p.width, ph: p.height,
        comX: Math.round(p.width / 2), comY: Math.round(p.height / 2),
      };
      const n = p.name.toUpperCase();

      if (n.includes("HEAD")) {
        p.pivotX = sil.comX;
        p.pivotY = Math.round(sil.maxY - sil.ph * 0.14);
        p.posX = 0;
        p.posY = Math.round(-(bodySil.comY - bodySil.minY));
        p.zIndex = 7;

        // Auto-position Face (Eyes & Mouth) inside HEAD silhouette
        state.face.eyeOffsetX = 0;
        state.face.eyeOffsetY = Math.round(sil.minY - p.pivotY + sil.ph * 0.42);
        state.face.eyeSpacing = Math.max(8, Math.round(sil.pw * 0.4));
        state.face.mouthOffsetX = 0;
        state.face.mouthOffsetY = Math.round(sil.minY - p.pivotY + sil.ph * 0.72);
        if (el.eyeOffX) el.eyeOffX.value = state.face.eyeOffsetX;
        if (el.eyeOffY) el.eyeOffY.value = state.face.eyeOffsetY;
        if (el.eyeSpacing) el.eyeSpacing.value = state.face.eyeSpacing;
        if (el.mouthOffX) el.mouthOffX.value = state.face.mouthOffsetX;
        if (el.mouthOffY) el.mouthOffY.value = state.face.mouthOffsetY;
        if (el.eyeMouthGap) el.eyeMouthGap.value = state.face.mouthOffsetY - state.face.eyeOffsetY;
        if (el.eyeMouthGapVal) el.eyeMouthGapVal.textContent = String(state.face.mouthOffsetY - state.face.eyeOffsetY);
      } else if (/L\.?\s*ARM|LEFT\s*ARM/i.test(p.name)) {
        p.pivotX = sil.comX;
        p.pivotY = Math.round(sil.minY + sil.ph * 0.16);
        p.posX = Math.round(-(bodySil.pw * 0.48));
        p.posY = Math.round(-(bodySil.ph * 0.28));
        p.zIndex = 3;
      } else if (/R\.?\s*ARM|RIGHT\s*ARM/i.test(p.name)) {
        p.pivotX = sil.comX;
        p.pivotY = Math.round(sil.minY + sil.ph * 0.16);
        p.posX = Math.round(bodySil.pw * 0.48);
        p.posY = Math.round(-(bodySil.ph * 0.28));
        p.zIndex = 8;
      } else if (/L\.?\s*LEG|LEFT\s*LEG/i.test(p.name)) {
        p.pivotX = sil.comX;
        p.pivotY = Math.round(sil.minY + sil.ph * 0.14);
        p.posX = Math.round(-(bodySil.pw * 0.24));
        p.posY = Math.round(bodySil.maxY - bodySil.comY - 2);
        p.zIndex = 2;
      } else if (/R\.?\s*LEG|RIGHT\s*LEG/i.test(p.name)) {
        p.pivotX = sil.comX;
        p.pivotY = Math.round(sil.minY + sil.ph * 0.14);
        p.posX = Math.round(bodySil.pw * 0.24);
        p.posY = Math.round(bodySil.maxY - bodySil.comY - 2);
        p.zIndex = 4;
      } else if (n.includes("L. WING") || n.includes("L WING") || n.includes("LEFT WING")) {
        p.pivotX = Math.round(sil.maxX - sil.pw * 0.15);
        p.pivotY = sil.comY;
        p.posX = Math.round(-(bodySil.pw * 0.35));
        p.posY = Math.round(-(bodySil.ph * 0.18));
        p.zIndex = 1;
      } else if (n.includes("WING")) {
        p.pivotX = Math.round(sil.minX + sil.pw * 0.15);
        p.pivotY = sil.comY;
        p.posX = Math.round(bodySil.pw * 0.35);
        p.posY = Math.round(-(bodySil.ph * 0.18));
        p.zIndex = 1;
      } else if (n.includes("TAIL")) {
        p.pivotX = Math.round(sil.minX + sil.pw * 0.15);
        p.pivotY = sil.comY;
        p.posX = Math.round(-(bodySil.pw * 0.42));
        p.posY = Math.round(bodySil.ph * 0.25);
        p.zIndex = 1;
      } else {
        p.pivotX = sil.comX;
        p.pivotY = sil.comY;
      }
    }

    refreshAllUI();
    renderAll();
    scheduleSaveDraft();
    showToast("🧠 Smart Auto-Design จัดโครงกระดูก, จุดหมุน, แขน-ขา และตา/ปากอัตโนมัติแล้ว!");
  }

  async function geminiAutoDesignRig() {
    const poseParts = getActivePoseParts();
    if (poseParts.length === 0) {
      showToast("ยังไม่มีชิ้นส่วนในโหมด Rig (กรุณา Slice ภาพก่อน)");
      return;
    }
    const apiKey = (el.geminiApiKeyInput?.value || "").trim().replace(/[\s"']/g, "");
    if (!apiKey) {
      showToast("กรุณากรอก Gemini API Key (ขึ้นต้นด้วย AIza...) ก่อนใช้งาน");
      return;
    }
    if (apiKey.startsWith("AQ.")) {
      const msg = "คีย์ที่ขึ้นต้นด้วย AQ. เป็นคีย์ Vertex AI ซึ่งเบราว์เซอร์บล็อก CORS บนเว็บ静的 (GitHub Pages) กรุณาใช้คีย์จาก Google AI Studio ที่ขึ้นต้นด้วย AIza... (หรือใช้ปุ่ม 🧠 Smart Auto-Design แทนครับ)";
      if (el.geminiStatusMsg) {
        el.geminiStatusMsg.style.display = "block";
        el.geminiStatusMsg.style.color = "#fbbf24";
        el.geminiStatusMsg.textContent = `⚠️ ${msg}`;
      }
      showToast(msg);
      return;
    }
    localStorage.setItem(GEMINI_KEY_STORAGE, apiKey);

    try {
      el.btnGeminiAutoDesign.disabled = true;
      el.btnGeminiAutoDesign.textContent = "⏳ Gemini กำลังวิเคราะห์ภาพ...";

      // Capture current character rig onto a clean 360x360 canvas
      const cap = document.createElement("canvas");
      cap.width = 360;
      cap.height = 360;
      const cg = cap.getContext("2d");
      cg.fillStyle = "#0d1117";
      cg.fillRect(0, 0, 360, 360);
      renderCharacterRig(cg, 180, 180, 1.4, false, false);
      const b64Img = cap.toDataURL("image/png").split(",")[1];

      const partSummary = poseParts.map((p) => ({
        name: p.name,
        width: p.width,
        height: p.height,
        pivotX: p.pivotX,
        pivotY: p.pivotY,
        posX: p.posX,
        posY: p.posY,
        zIndex: p.zIndex,
      }));

      const promptText = `You are a 2D game character rigging expert. Analyze the attached 2D character sprite and its modular parts list:
${JSON.stringify(partSummary)}
Return a strict JSON object with:
{
  "parts": [
    { "name": "<exact part name>", "pivotX": number, "pivotY": number, "posX": number, "posY": number, "rotation": number, "zIndex": number }
  ],
  "face": { "eyeOffsetX": number, "eyeOffsetY": number, "eyeSpacing": number, "mouthOffsetX": number, "mouthOffsetY": number },
  "summary": "<short Thai description of the rig design>"
}
Rules: BODY/TORSO is root at posX=0, posY=0. All other parts use posX/posY relative to BODY pivot. Ensure symmetric arm and leg placement and realistic joint pivots (neck, shoulders, hips, wing/tail roots).`;

      const isVertexExpressKey = apiKey.startsWith("AQ.");
      const modelsToTry = ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite", "gemini-2.5-flash"];
      let res = null;
      let lastErrTxt = "";
      for (const modelId of modelsToTry) {
        const endpoint = isVertexExpressKey
          ? `https://aiplatform.googleapis.com/v1/publishers/google/models/${modelId}:generateContent?key=${encodeURIComponent(apiKey)}`
          : `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${encodeURIComponent(apiKey)}`;

        const attempt = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(isVertexExpressKey ? { "x-goog-api-key": apiKey } : {}),
          },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [
                  { text: promptText },
                  { inlineData: { mimeType: "image/png", data: b64Img } },
                ],
              },
            ],
            generationConfig: { responseMimeType: "application/json" },
          }),
        });
        if (attempt.ok) {
          res = attempt;
          break;
        }
        lastErrTxt = `(${attempt.status} on ${modelId}): ${(await attempt.text()).slice(0, 160)}`;
        if (attempt.status !== 404 && attempt.status !== 400) break;
      }

      if (!res || !res.ok) {
        throw new Error(lastErrTxt || "ไม่สามารถเชื่อมต่อ Gemini API ได้");
      }

      const json = await res.json();
      let rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) throw new Error("ไม่ได้รับผลลัพธ์ JSON จาก Gemini");
      rawText = rawText.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```\s*$/i, "").trim();
      const firstBrace = rawText.indexOf("{");
      const lastBrace = rawText.lastIndexOf("}");
      if (firstBrace !== -1 && lastBrace > firstBrace) {
        rawText = rawText.slice(firstBrace, lastBrace + 1);
      }
      const design = JSON.parse(rawText);

      pushUndoSnapshot();
      for (const aiPart of design.parts || []) {
        const target = poseParts.find(
          (p) => p.name.toUpperCase() === String(aiPart.name).toUpperCase()
        );
        if (!target) continue;
        if (Number.isFinite(aiPart.pivotX)) target.pivotX = Math.round(aiPart.pivotX);
        if (Number.isFinite(aiPart.pivotY)) target.pivotY = Math.round(aiPart.pivotY);
        if (Number.isFinite(aiPart.posX)) target.posX = Math.round(aiPart.posX);
        if (Number.isFinite(aiPart.posY)) target.posY = Math.round(aiPart.posY);
        if (Number.isFinite(aiPart.rotation)) target.rotation = Math.round(aiPart.rotation);
        if (Number.isFinite(aiPart.zIndex)) target.zIndex = Math.round(aiPart.zIndex);
      }
      if (design.face) {
        if (Number.isFinite(design.face.eyeOffsetX)) state.face.eyeOffsetX = Math.round(design.face.eyeOffsetX);
        if (Number.isFinite(design.face.eyeOffsetY)) state.face.eyeOffsetY = Math.round(design.face.eyeOffsetY);
        if (Number.isFinite(design.face.eyeSpacing)) state.face.eyeSpacing = Math.max(0, Math.round(design.face.eyeSpacing));
        if (Number.isFinite(design.face.mouthOffsetX)) state.face.mouthOffsetX = Math.round(design.face.mouthOffsetX);
        if (Number.isFinite(design.face.mouthOffsetY)) state.face.mouthOffsetY = Math.round(design.face.mouthOffsetY);
      }

      refreshAllUI();
      renderAll();
      scheduleSaveDraft();
      if (el.geminiStatusMsg) {
        el.geminiStatusMsg.style.display = "block";
        el.geminiStatusMsg.style.color = "#34d399";
        el.geminiStatusMsg.textContent = `✓ ${design.summary || "ออกแบบ Rig สำเร็จ!"}`;
      }
      showToast(`🤖 Gemini AI: ${design.summary || "ออกแบบ Rig สำเร็จ!"}`);
    } catch (err) {
      if (el.geminiStatusMsg) {
        el.geminiStatusMsg.style.display = "block";
        el.geminiStatusMsg.style.color = "#fca5a5";
        el.geminiStatusMsg.textContent = `⚠️ ${err.message}`;
      }
      showToast(`⚠️ Gemini AI Error: ${err.message}`);
    } finally {
      el.btnGeminiAutoDesign.disabled = false;
      el.btnGeminiAutoDesign.textContent = "🤖 Gemini AI Auto-Design Rig";
    }
  }

  // =========================================================
  // AUTO-RIGGING & PIVOT GUESSING
  // =========================================================
  function getActivePoseParts() {
    if (state.activePose === "__MIXED__") {
      return state.parts;
    }
    return state.parts.filter((p) => p.pose === state.activePose);
  }

  function autoGuessPivots() {
    for (const p of state.parts) {
      const n = p.name.toUpperCase();
      if (n.includes("HEAD")) {
        p.pivotX = Math.round(p.width * 0.5);
        p.pivotY = Math.round(p.height * 0.85);
      } else if (n.includes("TORSO") || n.includes("BODY")) {
        p.pivotX = Math.round(p.width * 0.5);
        p.pivotY = Math.round(p.height * 0.5);
      } else if (n.includes("ARM")) {
        p.pivotX = Math.round(p.width * 0.5);
        p.pivotY = Math.round(p.height * 0.18);
      } else if (n.includes("LEG")) {
        p.pivotX = Math.round(p.width * 0.5);
        p.pivotY = Math.round(p.height * 0.15);
      } else if (n.includes("TAIL")) {
        p.pivotX = Math.round(p.width * 0.15);
        p.pivotY = Math.round(p.height * 0.5);
      } else if (n.includes("L. WING") || n.includes("L WING") || n.includes("LEFT WING")) {
        p.pivotX = Math.round(p.width * 0.85);
        p.pivotY = Math.round(p.height * 0.5);
      } else if (n.includes("WING")) {
        p.pivotX = Math.round(p.width * 0.15);
        p.pivotY = Math.round(p.height * 0.5);
      } else {
        p.pivotX = Math.round(p.width * 0.5);
        p.pivotY = Math.round(p.height * 0.5);
      }
    }
    updateInspectorUI();
    renderAll();
    scheduleSaveDraft();
  }

  function autoRigByTorso() {
    const poses = [...new Set(state.parts.map((p) => p.pose))];
    for (const pose of poses) {
      const poseParts = state.parts.filter((p) => p.pose === pose);
      if (poseParts.length === 0) continue;

      const torso =
        poseParts.find((p) => p.name.toUpperCase().includes("BODY")) ||
        poseParts.find((p) => p.name.toUpperCase().includes("TORSO")) ||
        poseParts[0];

      torso.parentId = null;
      torso.posX = 0;
      torso.posY = 0;
      torso.zIndex = 5;

      const tw = torso.width;
      const th = torso.height;

      for (const p of poseParts) {
        if (p.id === torso.id) continue;
        p.parentId = torso.id;
        const n = p.name.toUpperCase();

        if (n.includes("HEAD")) {
          p.posX = 0;
          p.posY = Math.round(-th * 0.45);
          p.zIndex = 7;
        } else if (n.includes("L.") || n.includes("LEFT ARM")) {
          p.posX = Math.round(-tw * 0.48);
          p.posY = Math.round(-th * 0.28);
          p.zIndex = 3;
        } else if (n.includes("RIGHT ARM") || n.includes("R. ARM")) {
          p.posX = Math.round(tw * 0.48);
          p.posY = Math.round(-th * 0.28);
          p.zIndex = 8;
        } else if (n.includes("LEFT LEG") || n.includes("L. LEG")) {
          p.posX = Math.round(-tw * 0.25);
          p.posY = Math.round(th * 0.42);
          p.zIndex = 2;
        } else if (n.includes("RIGHT LEG") || n.includes("R. LEG")) {
          p.posX = Math.round(tw * 0.25);
          p.posY = Math.round(th * 0.42);
          p.zIndex = 4;
        } else if (n.includes("TAIL")) {
          p.posX = Math.round(-tw * 0.45);
          p.posY = Math.round(th * 0.25);
          p.zIndex = 1;
        } else if (n.includes("L. WING") || n.includes("L WING") || n.includes("LEFT WING")) {
          p.posX = Math.round(-tw * 0.35);
          p.posY = Math.round(-th * 0.18);
          p.zIndex = 1;
        } else if (n.includes("R. WING") || n.includes("R WING") || n.includes("RIGHT WING") || n.includes("WING")) {
          p.posX = Math.round(tw * 0.35);
          p.posY = Math.round(-th * 0.18);
          p.zIndex = 1;
        } else {
          p.posX = 24;
          p.posY = 0;
          p.zIndex = 6;
        }
      }
    }

    const activeParts = getActivePoseParts();
    if (activeParts.length > 0 && !activeParts.some((p) => p.id === state.selectedPartId)) {
      state.selectedPartId = activeParts[0].id;
    }

    refreshAllUI();
    scheduleSaveDraft();
  }

  // =========================================================
  // FORWARD KINEMATICS & ANIMATION ENGINE
  // =========================================================
  function getAnimOffsets(partName, preset, t, propScale = 1) {
    const n = partName.toUpperCase();
    const out = { dx: 0, dy: 0, drot: 0 };
    const sFac = state.anim.autoBalance ? propScale : 1;

    if (preset === "idle") {
      const breath = Math.sin(t * 2.6);
      if (n.includes("BODY") || n.includes("TORSO")) {
        out.dy = breath * 2.5;
      } else if (n.includes("HEAD")) {
        out.dy = breath * 1.5;
        out.drot = Math.sin(t * 1.3) * 3;
      } else if (n.includes("ARM")) {
        const dir = n.includes("LEFT") || n.includes("L.") ? -1 : 1;
        out.drot = Math.sin(t * 2.6) * 5 * dir;
      } else if (n.includes("TAIL")) {
        out.drot = Math.sin(t * 4) * 14;
      }
    } else if (preset === "walk") {
      const s = Math.sin(t * 4.5);
      const c = Math.cos(t * 4.5);
      if (n.includes("BODY") || n.includes("TORSO")) {
        out.dy = Math.abs(c) * -3;
        out.drot = 3;
      } else if (n.includes("HEAD")) {
        out.drot = -2 + Math.sin(t * 4.5) * 2;
      } else if (n.includes("LEFT ARM") || n.includes("L. ARM")) {
        out.drot = s * 22;
      } else if (n.includes("RIGHT ARM") || n.includes("R. ARM")) {
        out.drot = -s * 22;
      } else if (n.includes("LEFT LEG")) {
        out.drot = -s * 26;
      } else if (n.includes("RIGHT LEG")) {
        out.drot = s * 26;
      } else if (n.includes("TAIL")) {
        out.drot = Math.sin(t * 6) * 10;
      }
    } else if (preset === "run") {
      const s = Math.sin(t * 9);
      const c = Math.cos(t * 9);
      if (n.includes("BODY") || n.includes("TORSO")) {
        out.dy = Math.abs(c) * -6;
        out.drot = 10;
      } else if (n.includes("HEAD")) {
        out.drot = -6 + Math.sin(t * 9) * 3;
      } else if (n.includes("LEFT ARM") || n.includes("L. ARM")) {
        out.drot = s * 42;
      } else if (n.includes("RIGHT ARM") || n.includes("R. ARM")) {
        out.drot = -s * 42;
      } else if (n.includes("LEFT LEG")) {
        out.drot = -s * 48;
      } else if (n.includes("RIGHT LEG")) {
        out.drot = s * 48;
      } else if (n.includes("TAIL")) {
        out.drot = Math.sin(t * 12) * 18 - 10;
      }
    } else if (preset === "jump") {
      const arc = Math.abs(Math.sin(t * 3.5));
      if (n.includes("BODY") || n.includes("TORSO")) {
        out.dy = -arc * 36;
        out.drot = -5;
      } else if (n.includes("ARM")) {
        const dir = n.includes("LEFT") || n.includes("L.") ? -1 : 1;
        out.drot = -120 * dir * arc;
      } else if (n.includes("LEG")) {
        out.drot = 22 * arc;
      } else if (n.includes("TAIL")) {
        out.drot = 25 * arc;
      }
    } else if (preset === "crouch") {
      const pulse = (Math.sin(t * 2) + 1) * 0.5;
      if (n.includes("BODY") || n.includes("TORSO")) {
        out.dy = 16 + pulse * 3;
        out.drot = 14;
      } else if (n.includes("HEAD")) {
        out.drot = -10;
      } else if (n.includes("LEG")) {
        out.dy = -8;
        out.drot = -32;
      } else if (n.includes("ARM")) {
        out.drot = 20;
      }
    } else if (preset === "slide") {
      if (n.includes("BODY") || n.includes("TORSO")) {
        out.dy = 22;
        out.drot = -48;
      } else if (n.includes("HEAD")) {
        out.drot = 30;
      } else if (n.includes("LEG")) {
        out.drot = 58;
      } else if (n.includes("ARM")) {
        out.drot = -35;
      }
    } else if (preset === "roll") {
      const spin = (t * 420) % 360;
      if (n.includes("BODY") || n.includes("TORSO")) {
        out.dy = 10 - Math.abs(Math.sin(t * 4)) * 14;
        out.drot = spin;
      } else if (n.includes("HEAD")) {
        out.drot = 20;
      } else if (n.includes("ARM")) {
        out.drot = 45;
      } else if (n.includes("LEG")) {
        out.drot = -55;
      }
    } else if (preset === "attack") {
      const phase = (t * 2.4) % 1;
      const swing = phase < 0.35 ? -phase / 0.35 : Math.sin(((phase - 0.35) / 0.65) * Math.PI);
      if (n.includes("BODY") || n.includes("TORSO")) {
        out.dx = swing * 12;
        out.drot = swing * 18;
      } else if (n.includes("HEAD")) {
        out.drot = -swing * 10;
      } else if (n.includes("RIGHT ARM") || n.includes("R. ARM")) {
        out.drot = phase < 0.35 ? -110 * (phase / 0.35) : -110 + 185 * ((phase - 0.35) / 0.65);
      } else if (n.includes("LEFT ARM") || n.includes("L. ARM")) {
        out.drot = -30 * swing;
      } else if (n.includes("LEG")) {
        out.drot = swing * 18;
      }
    } else if (preset === "hurt") {
      const hit = Math.abs(Math.sin(t * 5));
      if (n.includes("BODY") || n.includes("TORSO")) {
        out.dx = -hit * 10;
        out.dy = -hit * 4;
        out.drot = -hit * 24;
      } else if (n.includes("HEAD")) {
        out.drot = -hit * 22;
      } else if (n.includes("ARM")) {
        const dir = n.includes("LEFT") || n.includes("L.") ? -1 : 1;
        out.drot = dir * hit * 65;
      } else if (n.includes("LEG")) {
        out.drot = hit * 20;
      }
    }
    // Wing, Cape, Ear secondary animation across all presets
    if (n.includes("WING")) {
      const isLeft = n.includes("L.") || n.includes("L ") || n.includes("LEFT");
      const side = isLeft ? -1 : 1;
      if (preset === "idle") {
        out.drot = Math.sin(t * 3.2) * 10 * side;
      } else if (preset === "walk") {
        out.drot = Math.sin(t * 5) * 16 * side;
      } else if (preset === "run") {
        out.drot = Math.sin(t * 14) * 28 * side;
      } else if (preset === "jump") {
        out.drot = Math.sin(t * 16) * 38 * side;
      } else if (preset === "attack") {
        out.drot = -24 * side;
      } else if (preset === "hurt") {
        out.drot = 30 * side;
      } else {
        out.drot = Math.sin(t * 4) * 12 * side;
      }
      return out;
    }
    if (n.includes("CAPE") || n.includes("EAR")) {
      const speed = preset === "run" ? 12 : preset === "walk" ? 6 : 3;
      const amp = preset === "run" ? 16 : 6;
      out.drot = Math.sin(t * speed) * amp;
      return out;
    }
    return out;
  }

  function computeWorldTransforms(partsList, applyAnim = false) {
    const map = new Map();
    for (const p of partsList) map.set(p.id, p);

    let propScale = 1;
    if (applyAnim && state.anim.autoBalance && partsList.length > 0) {
      const body = partsList.find((p) => /BODY|TORSO/i.test(p.name));
      const refH = body ? body.height : 48;
      propScale = Math.min(2.2, Math.max(0.5, refH / 48));
    }

    const cache = new Map();
    const visiting = new Set();

    function resolve(partId) {
      if (cache.has(partId)) return cache.get(partId);
      const part = map.get(partId);
      if (!part) return { x: 0, y: 0, rotRad: 0 };

      if (visiting.has(partId)) {
        return { x: part.posX, y: part.posY, rotRad: (part.rotation * Math.PI) / 180 };
      }
      visiting.add(partId);

      const animOff = applyAnim
        ? getAnimOffsets(part.name, state.anim.preset, state.anim.time, propScale)
        : { dx: 0, dy: 0, drot: 0 };

      const lx = part.posX + animOff.dx * propScale;
      const ly = part.posY + animOff.dy * propScale;
      const lRotRad = ((part.rotation + animOff.drot) * Math.PI) / 180;

      let wx = lx;
      let wy = ly;
      let wRotRad = lRotRad;

      if (part.parentId && map.has(part.parentId)) {
        const parentTf = resolve(part.parentId);
        const cos = Math.cos(parentTf.rotRad);
        const sin = Math.sin(parentTf.rotRad);
        wx = parentTf.x + lx * cos - ly * sin;
        wy = parentTf.y + lx * sin + ly * cos;
        wRotRad = parentTf.rotRad + lRotRad;
      }

      visiting.delete(partId);
      const res = { x: wx, y: wy, rotRad: wRotRad };
      cache.set(partId, res);
      return res;
    }

    for (const p of partsList) resolve(p.id);
    return cache;
  }

  function renderCharacterRig(targetCtx, originX, originY, scale, applyAnim, showOverlays) {
    const poseParts = getActivePoseParts();
    if (poseParts.length === 0) return;

    const dirCfg = state.directions[state.activeDirection] || {
      flipX: false,
      flipY: false,
      offsetX: 0,
      offsetY: 0,
      rotation: 0,
    };

    const transforms = computeWorldTransforms(poseParts, applyAnim);

    // Build render queue combining parts + sockets
    const renderQueue = [];
    for (const p of poseParts) {
      const tf = transforms.get(p.id);
      renderQueue.push({
        kind: "part",
        z: p.zIndex,
        part: p,
        tf,
      });
    }

    for (const sock of state.sockets) {
      const parentTf = transforms.get(sock.parentId);
      if (!parentTf) continue;
      const parentPart = poseParts.find((p) => p.id === sock.parentId);
      const cos = Math.cos(parentTf.rotRad);
      const sin = Math.sin(parentTf.rotRad);
      const sx = parentTf.x + sock.offsetX * cos - sock.offsetY * sin;
      const sy = parentTf.y + sock.offsetX * sin + sock.offsetY * cos;
      const sRotRad = parentTf.rotRad + (sock.rotation * Math.PI) / 180;

      renderQueue.push({
        kind: "socket",
        z: (parentPart ? parentPart.zIndex : 5) + (sock.zOffset || 0.5),
        socket: sock,
        tf: { x: sx, y: sy, rotRad: sRotRad },
      });
    }

    // Facial Animation: Eye Blink & Mouth attached to HEAD
    const headPart =
      poseParts.find((p) => p.name.toUpperCase().includes("HEAD")) ||
      poseParts.find((p) => p.name.toUpperCase().includes("BODY")) ||
      poseParts[0];
    if (headPart) {
      const headTf = transforms.get(headPart.id);
      if (headTf) {
        const hcos = Math.cos(headTf.rotRad);
        const hsin = Math.sin(headTf.rotRad);

        // Eye Blink frame selection
        let eyeImg = state.face.eyeOpenImg;
        if (state.face.blinkEnabled && state.face.eyeClosedImg) {
          const interval = Math.max(0.6, state.face.blinkInterval || 3.0);
          const phase = (state.anim.time % interval);
          if (phase < 0.16) {
            eyeImg = state.face.eyeClosedImg;
          }
        }
        if (eyeImg) {
          const count = Number(state.face.eyeCount) === 1 ? 1 : 2;
          const spacing = Number(state.face.eyeSpacing ?? 22);
          const offsets = count === 2 ? [-spacing / 2, spacing / 2] : [0];
          for (const dx of offsets) {
            const lx = state.face.eyeOffsetX + dx;
            const ly = state.face.eyeOffsetY;
            const ex = headTf.x + lx * hcos - ly * hsin;
            const ey = headTf.y + lx * hsin + ly * hcos;
            renderQueue.push({
              kind: "face",
              z: headPart.zIndex + (state.face.eyeZ || 0.7),
              img: eyeImg,
              scale: state.face.eyeScale || 1,
              tf: { x: ex, y: ey, rotRad: headTf.rotRad },
            });
          }
        }

        // Mouth frame selection
        if (state.face.mouthMode !== "off") {
          let mouthImg = state.face.mouthClosedImg;
          if (state.face.mouthMode === "talk") {
            const step = Math.floor(state.anim.time * 7) % 4;
            if (step === 1 || step === 3) mouthImg = state.face.mouthHalfImg || state.face.mouthOpenImg || state.face.mouthClosedImg;
            else if (step === 2) mouthImg = state.face.mouthOpenImg || state.face.mouthHalfImg || state.face.mouthClosedImg;
          } else if (state.face.mouthMode === "pose") {
            if (state.anim.preset === "attack" || state.anim.preset === "hurt") {
              mouthImg = state.face.mouthOpenImg || state.face.mouthHalfImg || state.face.mouthClosedImg;
            } else if (state.anim.preset === "jump") {
              mouthImg = state.face.mouthHalfImg || state.face.mouthClosedImg;
            }
          }
          if (mouthImg) {
            const mx = headTf.x + state.face.mouthOffsetX * hcos - state.face.mouthOffsetY * hsin;
            const my = headTf.y + state.face.mouthOffsetX * hsin + state.face.mouthOffsetY * hcos;
            renderQueue.push({
              kind: "face",
              z: headPart.zIndex + (state.face.mouthZ || 0.8),
              img: mouthImg,
              scale: state.face.mouthScale || 1,
              tf: { x: mx, y: my, rotRad: headTf.rotRad },
            });
          }
        }
      }
    }

    renderQueue.sort((a, b) => a.z - b.z);

    targetCtx.save();
    targetCtx.translate(originX + dirCfg.offsetX * scale, originY + dirCfg.offsetY * scale);
    targetCtx.scale(scale * (dirCfg.flipX ? -1 : 1), scale * (dirCfg.flipY ? -1 : 1));
    targetCtx.rotate((dirCfg.rotation * Math.PI) / 180);

    // Draw Parts & Equipped Items
    for (const item of renderQueue) {
      if (item.kind === "part") {
        const { part, tf } = item;
        if (!part.img) continue;
        targetCtx.save();
        targetCtx.translate(tf.x, tf.y);
        targetCtx.rotate(tf.rotRad);
        targetCtx.scale(part.flipX ? -1 : 1, part.flipY ? -1 : 1);
        targetCtx.drawImage(part.img, -part.pivotX, -part.pivotY, part.width, part.height);

        if (showOverlays && part.id === state.selectedPartId) {
          targetCtx.strokeStyle = part.locked ? "#f59e0b" : "#38bdf8";
          targetCtx.lineWidth = 1.5 / scale;
          targetCtx.setLineDash([4 / scale, 3 / scale]);
          targetCtx.strokeRect(-part.pivotX, -part.pivotY, part.width, part.height);

          if (part.locked) {
            targetCtx.font = `${Math.max(10, 12 / scale)}px sans-serif`;
            targetCtx.fillText("🔒", -part.pivotX + 2 / scale, -part.pivotY + 12 / scale);
          } else {
            // Circular Curved-Arrow Rotation Handle (↻)
          const stemLen = 20 / scale;
          const handleY = -part.pivotY - stemLen;
          const hr = 8 / scale;
          targetCtx.setLineDash([]);
          targetCtx.strokeStyle = "#38bdf8";
          targetCtx.lineWidth = 1.5 / scale;
          targetCtx.beginPath();
          targetCtx.moveTo(0, -part.pivotY);
          targetCtx.lineTo(0, handleY);
          targetCtx.stroke();

          targetCtx.fillStyle = "#0f172a";
          targetCtx.strokeStyle = "#facc15";
          targetCtx.lineWidth = 1.8 / scale;
          targetCtx.beginPath();
          targetCtx.arc(0, handleY, hr, 0, Math.PI * 2);
          targetCtx.fill();
          targetCtx.stroke();

          // Curved arrow arc inside handle
          targetCtx.strokeStyle = "#facc15";
          targetCtx.lineWidth = 1.5 / scale;
          targetCtx.beginPath();
          targetCtx.arc(0, handleY, hr * 0.55, -Math.PI * 0.75, Math.PI * 0.55);
          targetCtx.stroke();
          // Arrowhead
          const ax = Math.cos(Math.PI * 0.55) * hr * 0.55;
          const ay = handleY + Math.sin(Math.PI * 0.55) * hr * 0.55;
          targetCtx.beginPath();
          targetCtx.moveTo(ax - 2.5 / scale, ay - 2 / scale);
          targetCtx.lineTo(ax, ay);
            targetCtx.lineTo(ax + 2.5 / scale, ay - 2.5 / scale);
            targetCtx.stroke();
          }
        }
        targetCtx.restore();
      } else if (item.kind === "face") {
        const { img, tf, scale: fScale } = item;
        targetCtx.save();
        targetCtx.translate(tf.x, tf.y);
        targetCtx.rotate(tf.rotRad);
        targetCtx.scale(fScale, fScale);
        targetCtx.drawImage(img, -img.width / 2, -img.height / 2);
        targetCtx.restore();
      } else if (item.kind === "socket") {
        const { socket, tf } = item;
        if (socket.img) {
          targetCtx.save();
          targetCtx.translate(tf.x, tf.y);
          targetCtx.rotate(tf.rotRad);
          targetCtx.scale((socket.flipX ? -1 : 1) * socket.scale, socket.scale);
          targetCtx.drawImage(
            socket.img,
            -socket.img.width / 2,
            -socket.img.height / 2
          );
          targetCtx.restore();
        }
      }
    }

    // Overlays: Rig Guides, Bones, Pivots, Sockets
    if (showOverlays) {
      if (state.view.showRigGuides) {
        targetCtx.save();
        // 1. Center Symmetry Axis (x = 0)
        targetCtx.strokeStyle = "rgba(52, 211, 153, 0.38)";
        targetCtx.lineWidth = 1 / scale;
        targetCtx.setLineDash([5 / scale, 4 / scale]);
        targetCtx.beginPath();
        targetCtx.moveTo(0, -140);
        targetCtx.lineTo(0, 140);
        targetCtx.stroke();

        // 2. Arm & Leg Level Alignment Lines
        const leftArm = poseParts.find((p) => /L\.?\s*ARM|LEFT\s*ARM/i.test(p.name));
        const rightArm = poseParts.find((p) => /R\.?\s*ARM|RIGHT\s*ARM/i.test(p.name));
        const leftLeg = poseParts.find((p) => /L\.?\s*LEG|LEFT\s*LEG/i.test(p.name));
        const rightLeg = poseParts.find((p) => /R\.?\s*LEG|RIGHT\s*LEG/i.test(p.name));

        const drawLimbPairGuide = (a, b, color) => {
          if (!a || !b) return;
          const tfA = transforms.get(a.id);
          const tfB = transforms.get(b.id);
          if (!tfA || !tfB) return;
          const isPairSel = a.id === state.selectedPartId || b.id === state.selectedPartId;
          targetCtx.strokeStyle = isPairSel ? "#f472b6" : color;
          targetCtx.lineWidth = (isPairSel ? 1.5 : 1) / scale;
          targetCtx.setLineDash([3 / scale, 3 / scale]);
          // Horizontal level lines from each limb
          targetCtx.beginPath();
          targetCtx.moveTo(tfA.x - 16, tfA.y);
          targetCtx.lineTo(tfB.x + 16, tfA.y);
          if (Math.abs(tfA.y - tfB.y) > 0.5) {
            targetCtx.moveTo(tfA.x - 16, tfB.y);
            targetCtx.lineTo(tfB.x + 16, tfB.y);
          }
          targetCtx.stroke();

          // Mirror X indicator when one of the pair is selected
          if (isPairSel) {
            const other = a.id === state.selectedPartId ? tfB : tfA;
            const mirrorX = -other.x;
            targetCtx.strokeStyle = "rgba(250, 204, 21, 0.7)";
            targetCtx.beginPath();
            targetCtx.moveTo(mirrorX, other.y - 24);
            targetCtx.lineTo(mirrorX, other.y + 24);
            targetCtx.stroke();
          }
        };

        drawLimbPairGuide(leftArm, rightArm, "rgba(56, 189, 248, 0.35)");
        drawLimbPairGuide(leftLeg, rightLeg, "rgba(251, 146, 60, 0.35)");
        targetCtx.restore();
      }

      if (state.view.showBones) {
        targetCtx.save();
        for (const p of poseParts) {
          if (!p.parentId) continue;
          const childTf = transforms.get(p.id);
          const parentTf = transforms.get(p.parentId);
          if (!childTf || !parentTf) continue;
          targetCtx.strokeStyle = "#22d3ee";
          targetCtx.lineWidth = 2 / scale;
          targetCtx.beginPath();
          targetCtx.moveTo(parentTf.x, parentTf.y);
          targetCtx.lineTo(childTf.x, childTf.y);
          targetCtx.stroke();
        }
        targetCtx.restore();
      }

      if (state.view.showPivots) {
        for (const p of poseParts) {
          const tf = transforms.get(p.id);
          if (!tf) continue;
          const isSel = p.id === state.selectedPartId;
          const r = (isSel ? 6 : 4) / scale;
          targetCtx.save();
          targetCtx.translate(tf.x, tf.y);
          targetCtx.fillStyle = isSel ? "#facc15" : "#fb923c";
          targetCtx.strokeStyle = "#0f172a";
          targetCtx.lineWidth = 1.5 / scale;
          targetCtx.beginPath();
          targetCtx.arc(0, 0, r, 0, Math.PI * 2);
          targetCtx.fill();
          targetCtx.stroke();
          targetCtx.restore();
        }
      }

      if (state.view.showSockets) {
        for (const sock of state.sockets) {
          const parentTf = transforms.get(sock.parentId);
          if (!parentTf) continue;
          const cos = Math.cos(parentTf.rotRad);
          const sin = Math.sin(parentTf.rotRad);
          const sx = parentTf.x + sock.offsetX * cos - sock.offsetY * sin;
          const sy = parentTf.y + sock.offsetX * sin + sock.offsetY * cos;
          const d = 6 / scale;
          targetCtx.save();
          targetCtx.translate(sx, sy);
          targetCtx.rotate(Math.PI / 4);
          targetCtx.fillStyle = sock.id === state.selectedSocketId ? "#34d399" : "#10b981";
          targetCtx.strokeStyle = "#064e3b";
          targetCtx.lineWidth = 1.5 / scale;
          targetCtx.fillRect(-d / 2, -d / 2, d, d);
          targetCtx.strokeRect(-d / 2, -d / 2, d, d);
          targetCtx.restore();
        }
      }
    }

    targetCtx.restore();
  }

  // =========================================================
  // MAIN CANVAS RENDERING
  // =========================================================
  function resizeCanvas() {
    const rect = el.canvasWrapper.getBoundingClientRect();
    el.mainCanvas.width = Math.max(100, Math.floor(rect.width));
    el.mainCanvas.height = Math.max(100, Math.floor(rect.height));
  }

  function fitCanvasToContent() {
    resizeCanvas();
    const cw = el.mainCanvas.width;
    const ch = el.mainCanvas.height;

    if (state.mode === "slice" && state.sheetImg) {
      const margin = 40;
      const sx = (cw - margin) / state.sheetImg.width;
      const sy = (ch - margin) / state.sheetImg.height;
      state.view.zoom = Math.min(2, Math.max(0.15, Math.min(sx, sy)));
      state.view.panX = (cw - state.sheetImg.width * state.view.zoom) / 2;
      state.view.panY = (ch - state.sheetImg.height * state.view.zoom) / 2;
    } else {
      state.view.zoom = 1.8;
      state.view.panX = cw / 2;
      state.view.panY = ch / 2;
    }
    el.zoomLabel.textContent = `${Math.round(state.view.zoom * 100)}%`;
  }

  function screenToWorld(sx, sy) {
    return {
      x: (sx - state.view.panX) / state.view.zoom,
      y: (sy - state.view.panY) / state.view.zoom,
    };
  }

  function renderMainCanvas() {
    const w = el.mainCanvas.width;
    const h = el.mainCanvas.height;
    ctx.clearRect(0, 0, w, h);

    // Optional Grid
    if (state.view.showGrid) {
      const step = 32 * state.view.zoom;
      if (step >= 8) {
        ctx.save();
        ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
        ctx.lineWidth = 1;
        const offX = ((state.view.panX % step) + step) % step;
        const offY = ((state.view.panY % step) + step) % step;
        ctx.beginPath();
        for (let x = offX; x < w; x += step) {
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
        }
        for (let y = offY; y < h; y += step) {
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    if (state.mode === "slice") {
      if (!state.sheetImg) return;
      ctx.save();
      ctx.translate(state.view.panX, state.view.panY);
      ctx.scale(state.view.zoom, state.view.zoom);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(state.sheetImg, 0, 0);

      // Draw Crop Boxes
      for (const box of state.cropBoxes) {
        const isSel = box.id === state.selectedCropId || state.selectedCropIds.includes(box.id);
        const isIncluded = box.inAnim !== false;
        ctx.strokeStyle = isSel
          ? "#38bdf8"
          : isIncluded
            ? "rgba(16, 185, 129, 0.85)"
            : "rgba(100, 116, 139, 0.45)";
        ctx.lineWidth = (isSel ? 2.5 : 1.5) / state.view.zoom;
        ctx.fillStyle = isSel
          ? "rgba(56, 189, 248, 0.14)"
          : isIncluded
            ? "rgba(16, 185, 129, 0.05)"
            : "rgba(15, 23, 42, 0.45)";
        if (!isIncluded) ctx.setLineDash([4 / state.view.zoom, 4 / state.view.zoom]);
        ctx.fillRect(box.x, box.y, box.w, box.h);
        ctx.strokeRect(box.x, box.y, box.w, box.h);
        ctx.setLineDash([]);

        // Center Crosshair & Axes inside Crop Box
        if (state.view.showCropCenter) {
          const cx = box.x + box.w / 2;
          const cy = box.y + box.h / 2;
          const crossSize = Math.min(box.w, box.h) * 0.18;
          const arm = Math.max(4 / state.view.zoom, Math.min(10 / state.view.zoom, crossSize));

          ctx.save();
          // Dashed center axes
          ctx.strokeStyle = isSel ? "rgba(250, 204, 21, 0.5)" : "rgba(255, 255, 255, 0.22)";
          ctx.lineWidth = 1 / state.view.zoom;
          ctx.setLineDash([3 / state.view.zoom, 3 / state.view.zoom]);
          ctx.beginPath();
          ctx.moveTo(cx, box.y);
          ctx.lineTo(cx, box.y + box.h);
          ctx.moveTo(box.x, cy);
          ctx.lineTo(box.x + box.w, cy);
          ctx.stroke();

          // Center reticle (+ and circle)
          ctx.setLineDash([]);
          ctx.strokeStyle = isSel ? "#facc15" : "rgba(250, 204, 21, 0.65)";
          ctx.lineWidth = (isSel ? 1.8 : 1.2) / state.view.zoom;
          ctx.beginPath();
          ctx.moveTo(cx - arm, cy);
          ctx.lineTo(cx + arm, cy);
          ctx.moveTo(cx, cy - arm);
          ctx.lineTo(cx, cy + arm);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(cx, cy, 2.5 / state.view.zoom, 0, Math.PI * 2);
          ctx.fillStyle = isSel ? "#facc15" : "rgba(250, 204, 21, 0.7)";
          ctx.fill();
          ctx.restore();
        }

        // Label
        ctx.font = `${Math.max(9, 11 / state.view.zoom)}px monospace`;
        ctx.fillStyle = isSel ? "#38bdf8" : "#6ee7b7";
        ctx.fillText(`${box.pose}:${box.partName}`, box.x + 3 / state.view.zoom, box.y + 12 / state.view.zoom);

        // Resize handles if selected
        if (isSel) {
          const hs = 7 / state.view.zoom;
          const handles = getCropBoxHandles(box);
          ctx.fillStyle = "#facc15";
          for (const hPos of Object.values(handles)) {
            ctx.fillRect(hPos.x - hs / 2, hPos.y - hs / 2, hs, hs);
          }
        }
      }

      // Active Snap Guide Lines
      if (runtime.activeSnapGuides.x.length > 0 || runtime.activeSnapGuides.y.length > 0) {
        ctx.save();
        ctx.strokeStyle = "#f472b6";
        ctx.lineWidth = 1.5 / state.view.zoom;
        ctx.setLineDash([4 / state.view.zoom, 3 / state.view.zoom]);
        for (const gx of runtime.activeSnapGuides.x) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, state.sheetImg.height);
          ctx.stroke();
        }
        for (const gy of runtime.activeSnapGuides.y) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(state.sheetImg.width, gy);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Draw Pose Group Drag Handles (🖐️ STAND, 🖐️ RUN, ...)
      for (const gh of getPoseGroupHandles()) {
        ctx.save();
        ctx.fillStyle = "rgba(99, 102, 241, 0.92)";
        ctx.strokeStyle = "#e0e7ff";
        ctx.lineWidth = 1 / state.view.zoom;
        ctx.fillRect(gh.x, gh.y, gh.w, gh.h);
        ctx.strokeRect(gh.x, gh.y, gh.w, gh.h);
        ctx.font = `bold ${Math.max(8, 10 / state.view.zoom)}px sans-serif`;
        ctx.fillStyle = "#ffffff";
        ctx.fillText(`🖐 ${gh.pose} (${gh.count})`, gh.x + 5 / state.view.zoom, gh.y + 12.5 / state.view.zoom);
        ctx.restore();
      }

      // Marquee Selection Box or Saved Selection Region
      const mr = runtime.marqueeRect || runtime.selectionRegion;
      if (mr) {
        ctx.save();
        ctx.strokeStyle = runtime.marqueeRect ? "#38bdf8" : "#22d3ee";
        ctx.fillStyle = runtime.marqueeRect ? "rgba(56, 189, 248, 0.15)" : "rgba(34, 211, 238, 0.10)";
        ctx.lineWidth = 1.5 / state.view.zoom;
        ctx.setLineDash([4 / state.view.zoom, 3 / state.view.zoom]);
        ctx.fillRect(mr.x, mr.y, mr.w, mr.h);
        ctx.strokeRect(mr.x, mr.y, mr.w, mr.h);
        if (!runtime.marqueeRect) {
          ctx.font = `bold ${Math.max(9, 11 / state.view.zoom)}px sans-serif`;
          ctx.fillStyle = "#22d3ee";
          ctx.fillText("พื้นที่คลุมเลือก (กด 🧩 หรือ ⚡)", mr.x + 4 / state.view.zoom, mr.y - 5 / state.view.zoom);
        }
        ctx.restore();
      }
      ctx.restore();
    } else {
      // Rig Mode: Origin crosshair
      ctx.save();
      ctx.strokeStyle = "rgba(248, 113, 113, 0.35)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(state.view.panX - 18, state.view.panY);
      ctx.lineTo(state.view.panX + 18, state.view.panY);
      ctx.moveTo(state.view.panX, state.view.panY - 18);
      ctx.lineTo(state.view.panX, state.view.panY + 18);
      ctx.stroke();
      ctx.restore();

      renderCharacterRig(ctx, state.view.panX, state.view.panY, state.view.zoom, false, true);
    }
  }

  function renderAnimPreviewCanvas() {
    const w = el.animPreviewCanvas.width;
    const h = el.animPreviewCanvas.height;
    animCtx.clearRect(0, 0, w, h);

    const groundY = h - 22 + state.anim.panY;

    // Ground line
    animCtx.strokeStyle = state.anim.snapToGround ? "#38bdf8" : "#334155";
    animCtx.lineWidth = 1;
    animCtx.beginPath();
    animCtx.moveTo(0, groundY);
    animCtx.lineTo(w, groundY);
    animCtx.stroke();

    let originY = h / 2 + 6 + state.anim.panY;
    if (state.anim.snapToGround) {
      const poseParts = getActivePoseParts();
      if (poseParts.length > 0) {
        const useDynamicBalance =
          state.anim.autoBalance &&
          state.anim.preset !== "jump" &&
          state.anim.preset !== "roll";
        const transforms = computeWorldTransforms(poseParts, useDynamicBalance);
        let maxBottom = -Infinity;
        for (const p of poseParts) {
          const tf = transforms.get(p.id);
          if (!tf) continue;
          const bottom = tf.y + (p.height - p.pivotY);
          if (bottom > maxBottom) maxBottom = bottom;
        }
        if (Number.isFinite(maxBottom)) {
          originY = groundY - maxBottom * state.anim.zoom;
        }
      }
    }

    renderCharacterRig(animCtx, w / 2 + state.anim.panX, originY, state.anim.zoom, true, false);
  }

  function animationLoop(now) {
    const dt = Math.min(0.1, (now - runtime.lastFrameTime) / 1000);
    runtime.lastFrameTime = now;

    if (state.anim.playing) {
      state.anim.time += dt * state.anim.speed;
    }

    renderMainCanvas();
    renderAnimPreviewCanvas();
    requestAnimationFrame(animationLoop);
  }

  // =========================================================
  // CROP BOX HANDLES & HIT TESTING
  // =========================================================
  function getCropBoxHandles(box) {
    return {
      nw: { x: box.x, y: box.y },
      n: { x: box.x + box.w / 2, y: box.y },
      ne: { x: box.x + box.w, y: box.y },
      e: { x: box.x + box.w, y: box.y + box.h / 2 },
      se: { x: box.x + box.w, y: box.y + box.h },
      s: { x: box.x + box.w / 2, y: box.y + box.h },
      sw: { x: box.x, y: box.y + box.h },
      w: { x: box.x, y: box.y + box.h / 2 },
    };
  }

  function hitTestCropHandle(box, wx, wy) {
    const tol = 8 / state.view.zoom;
    const handles = getCropBoxHandles(box);
    for (const [name, pt] of Object.entries(handles)) {
      if (Math.abs(wx - pt.x) <= tol && Math.abs(wy - pt.y) <= tol) {
        return name;
      }
    }
    return null;
  }

  function hitTestSelectedRotateHandle(wx, wy) {
    const part = state.parts.find((p) => p.id === state.selectedPartId);
    if (!part) return null;
    const poseParts = getActivePoseParts();
    const tf = computeWorldTransforms(poseParts, false).get(part.id);
    if (!tf) return null;

    const dirCfg = state.directions[state.activeDirection] || {
      flipX: false, flipY: false, offsetX: 0, offsetY: 0, rotation: 0
    };
    const stemLen = 20 / state.view.zoom;
    const localY = -part.pivotY - stemLen;
    const cos = Math.cos(tf.rotRad);
    const sin = Math.sin(tf.rotRad);
    const cx = tf.x - localY * sin;
    const cy = tf.y + localY * cos;

    // Convert character-local coords to world coords
    const drad = (dirCfg.rotation * Math.PI) / 180;
    const dcos = Math.cos(drad);
    const dsin = Math.sin(drad);
    const rx = (cx * dcos - cy * dsin) * (dirCfg.flipX ? -1 : 1) + dirCfg.offsetX;
    const ry = (cx * dsin + cy * dcos) * (dirCfg.flipY ? -1 : 1) + dirCfg.offsetY;
    const pivWorldX = (tf.x * dcos - tf.y * dsin) * (dirCfg.flipX ? -1 : 1) + dirCfg.offsetX;
    const pivWorldY = (tf.x * dsin + tf.y * dcos) * (dirCfg.flipY ? -1 : 1) + dirCfg.offsetY;

    const tol = Math.max(10, 12 / state.view.zoom);
    if (Math.hypot(wx - rx, wy - ry) <= tol) {
      return { part, pivWorldX, pivWorldY };
    }
    return null;
  }

  function hitTestFaceFeature(wx, wy) {
    if (!state.face.eyeOpenImg && !state.face.mouthClosedImg && !state.face.mouthOpenImg) return null;
    const poseParts = getActivePoseParts();
    const headPart =
      poseParts.find((p) => p.name.toUpperCase().includes("HEAD")) ||
      poseParts.find((p) => p.name.toUpperCase().includes("BODY")) ||
      poseParts[0];
    if (!headPart) return null;
    const headTf = computeWorldTransforms(poseParts, false).get(headPart.id);
    if (!headTf) return null;

    const dirCfg = state.directions[state.activeDirection] || {
      flipX: false, flipY: false, offsetX: 0, offsetY: 0, rotation: 0
    };
    let cx = (wx - dirCfg.offsetX) / (dirCfg.flipX ? -1 : 1);
    let cy = (wy - dirCfg.offsetY) / (dirCfg.flipY ? -1 : 1);
    const drad = (-dirCfg.rotation * Math.PI) / 180;
    const rx = cx * Math.cos(drad) - cy * Math.sin(drad);
    const ry = cx * Math.sin(drad) + cy * Math.cos(drad);

    const hcos = Math.cos(headTf.rotRad);
    const hsin = Math.sin(headTf.rotRad);
    const tol = Math.max(12, 16 / state.view.zoom);

    if (state.face.eyeOpenImg) {
      const ex = headTf.x + state.face.eyeOffsetX * hcos - state.face.eyeOffsetY * hsin;
      const ey = headTf.y + state.face.eyeOffsetX * hsin + state.face.eyeOffsetY * hcos;
      if (Math.hypot(rx - ex, ry - ey) <= tol + (state.face.eyeSpacing || 22) * 0.5) {
        return { feature: "eye", headRotRad: headTf.rotRad };
      }
    }
    if (state.face.mouthClosedImg || state.face.mouthOpenImg || state.face.mouthHalfImg) {
      const mx = headTf.x + state.face.mouthOffsetX * hcos - state.face.mouthOffsetY * hsin;
      const my = headTf.y + state.face.mouthOffsetX * hsin + state.face.mouthOffsetY * hcos;
      if (Math.hypot(rx - mx, ry - my) <= tol) {
        return { feature: "mouth", headRotRad: headTf.rotRad };
      }
    }
    return null;
  }

  function hitTestSocketNode(wx, wy) {
    if (!state.view.showSockets || state.sockets.length === 0) return null;
    const dirCfg = state.directions[state.activeDirection] || {
      flipX: false, flipY: false, offsetX: 0, offsetY: 0, rotation: 0
    };
    let cx = (wx - dirCfg.offsetX) / (dirCfg.flipX ? -1 : 1);
    let cy = (wy - dirCfg.offsetY) / (dirCfg.flipY ? -1 : 1);
    const rad = (-dirCfg.rotation * Math.PI) / 180;
    const rx = cx * Math.cos(rad) - cy * Math.sin(rad);
    const ry = cx * Math.sin(rad) + cy * Math.cos(rad);

    const poseParts = getActivePoseParts();
    const transforms = computeWorldTransforms(poseParts, false);
    const tol = Math.max(8, 10 / state.view.zoom);

    for (let i = state.sockets.length - 1; i >= 0; i--) {
      const sock = state.sockets[i];
      const parentTf = transforms.get(sock.parentId);
      if (!parentTf) continue;
      const cos = Math.cos(parentTf.rotRad);
      const sin = Math.sin(parentTf.rotRad);
      const sx = parentTf.x + sock.offsetX * cos - sock.offsetY * sin;
      const sy = parentTf.y + sock.offsetX * sin + sock.offsetY * cos;
      if (Math.hypot(rx - sx, ry - sy) <= tol) {
        return { socket: sock, parentTf };
      }
    }
    return null;
  }

  function hitTestRigPart(wx, wy) {
    // Convert world coords into character local space (accounting for active direction)
    const dirCfg = state.directions[state.activeDirection] || {
      flipX: false, flipY: false, offsetX: 0, offsetY: 0, rotation: 0
    };
    let cx = wx - dirCfg.offsetX;
    let cy = wy - dirCfg.offsetY;
    cx /= dirCfg.flipX ? -1 : 1;
    cy /= dirCfg.flipY ? -1 : 1;
    const rad = (-dirCfg.rotation * Math.PI) / 180;
    const rx = cx * Math.cos(rad) - cy * Math.sin(rad);
    const ry = cx * Math.sin(rad) + cy * Math.cos(rad);

    const poseParts = [...getActivePoseParts()].sort((a, b) => b.zIndex - a.zIndex);
    const transforms = computeWorldTransforms(poseParts, false);

    for (const p of poseParts) {
      const tf = transforms.get(p.id);
      if (!tf) continue;
      const dx = rx - tf.x;
      const dy = ry - tf.y;
      const cos = Math.cos(-tf.rotRad);
      const sin = Math.sin(-tf.rotRad);
      const lx = dx * cos - dy * sin;
      const ly = dx * sin + dy * cos;

      if (
        lx >= -p.pivotX &&
        lx <= p.width - p.pivotX &&
        ly >= -p.pivotY &&
        ly <= p.height - p.pivotY
      ) {
        return { part: p, localX: lx + p.pivotX, localY: ly + p.pivotY };
      }
    }
    return null;
  }

  // =========================================================
  // RIGHT-CLICK CONTEXT MENU (COPY / PASTE STYLE & POSE ROW)
  // =========================================================
  function hideCropContextMenu() {
    if (el.cropContextMenu) el.cropContextMenu.hidden = true;
  }

  function copyPoseRowLayout(sourcePose) {
    const rowBoxes = state.cropBoxes.filter((b) => b.pose === sourcePose);
    if (rowBoxes.length === 0) return;
    const baseY = Math.min(...rowBoxes.map((b) => b.y));
    runtime.copiedPoseLayout = {
      sourcePose,
      boxes: rowBoxes.map((b) => ({
        partName: b.partName,
        x: b.x,
        relY: b.y - baseY,
        w: b.w,
        h: b.h,
      })),
    };
    showToast(`คัดลอกชุดกรอบทั้งแถว "${sourcePose}" (${rowBoxes.length} ชิ้น) แล้ว!`);
  }

  function pastePoseRowLayoutTo(targetPose) {
    const layout = runtime.copiedPoseLayout;
    if (!layout) return;

    const existing = state.cropBoxes.filter((b) => b.pose === targetPose);
    let targetBaseY = 0;

    if (existing.length > 0) {
      targetBaseY = Math.min(...existing.map((b) => b.y));
    } else if (state.sheetImg) {
      const rows = Math.max(1, parseInt(el.sliceRows.value, 10) || 1);
      const rowLabels = parseLabels(el.rowLabelsInput.value, rows, "POSE");
      const rIdx = Math.max(0, rowLabels.indexOf(targetPose));
      targetBaseY = Math.round(rIdx * (state.sheetImg.height / rows));
    }

    // Remove old boxes of targetPose and replace with copied layout
    state.cropBoxes = state.cropBoxes.filter((b) => b.pose !== targetPose);
    for (const tmpl of layout.boxes) {
      const newBox = {
        id: uid("crop"),
        pose: targetPose,
        partName: tmpl.partName,
        x: tmpl.x,
        y: Math.round(targetBaseY + tmpl.relY),
        w: tmpl.w,
        h: tmpl.h,
      };
      if (state.view.snapToPixels) {
        snapSingleCropBoxToPixels(newBox);
      }
      state.cropBoxes.push(newBox);
    }

    updateInspectorUI();
    renderCropGallery();
    scheduleSaveDraft();
  }

  function openCropContextMenu(box, clientX, clientY) {
    if (!box || !el.cropContextMenu) return;
    runtime.contextTargetBoxId = box.id;
    state.selectedCropId = box.id;
    updateInspectorUI();

    el.ctxMenuHeader.textContent = `${box.pose} : ${box.partName} (${box.w}×${box.h})`;
    if (el.ctxAddToRig) {
      const selCount = state.selectedCropIds.includes(box.id) ? state.selectedCropIds.length : 1;
      el.ctxAddToRig.textContent =
        selCount > 1
          ? `➕ Add ${selCount} Selected to Rig & Animate View`
          : `➕ Add "${box.partName}" to Rig & Animate View`;
    }
    el.ctxPasteBoxStyle.disabled = !runtime.copiedBoxStyle;
    el.ctxPastePoseAll.disabled = !runtime.copiedPoseLayout;

    // Build target pose buttons
    el.ctxPastePoseTargets.innerHTML = "";
    if (runtime.copiedPoseLayout) {
      const rows = Math.max(1, parseInt(el.sliceRows.value, 10) || 1);
      const rowLabels = parseLabels(el.rowLabelsInput.value, rows, "POSE");
      const allPoses = [...new Set([...rowLabels, ...state.cropBoxes.map((b) => b.pose)])];
      for (const pose of allPoses) {
        if (pose === runtime.copiedPoseLayout.sourcePose) continue;
        const btn = document.createElement("button");
        btn.className = "ctx-item";
        btn.textContent = `↳ วางลงท่า: ${pose}`;
        btn.onclick = () => {
          pastePoseRowLayoutTo(pose);
          showToast(`วางชุดกรอบจาก "${runtime.copiedPoseLayout.sourcePose}" ลง "${pose}" แล้ว!`);
          hideCropContextMenu();
        };
        el.ctxPastePoseTargets.appendChild(btn);
      }
    }

    el.cropContextMenu.hidden = false;
    const menuW = 270;
    const menuH = 260;
    const left = Math.min(window.innerWidth - menuW - 8, clientX);
    const top = Math.min(window.innerHeight - menuH - 8, clientY);
    el.cropContextMenu.style.left = `${Math.max(8, left)}px`;
    el.cropContextMenu.style.top = `${Math.max(8, top)}px`;
  }

  // Canvas Mouse Events
  el.mainCanvas.addEventListener("mousedown", (e) => {
    const rect = el.mainCanvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const world = screenToWorld(sx, sy);

    if (e.button === 2) return; // Right-click only opens context menu

    if (e.button === 1 || runtime.spacePressed || state.tool === "pan") {
      runtime.isDragging = true;
      runtime.dragType = "pan";
      runtime.dragStartScreen = { x: sx, y: sy };
      runtime.dragStartObj = { panX: state.view.panX, panY: state.view.panY };
      return;
    }

    if (state.mode === "slice") {
      // Check Pose Group Drag Handles first (🖐️ STAND, 🖐️ RUN)
      for (const gh of getPoseGroupHandles()) {
        if (world.x >= gh.x && world.x <= gh.x + gh.w && world.y >= gh.y && world.y <= gh.y + gh.h) {
          pushUndoSnapshot();
          runtime.isDragging = true;
          runtime.dragType = "pose-group-move";
          runtime.dragStartWorld = world;
          runtime.dragStartObj = {
            pose: gh.pose,
            boxes: state.cropBoxes
              .filter((b) => b.pose === gh.pose)
              .map((b) => ({ id: b.id, x: b.x, y: b.y })),
          };
          return;
        }
      }

      // Check selected box handles first
      const selBox = state.cropBoxes.find((b) => b.id === state.selectedCropId);
      if (selBox) {
        const handle = hitTestCropHandle(selBox, world.x, world.y);
        if (handle) {
          pushUndoSnapshot();
          runtime.isDragging = true;
          runtime.dragType = "crop-resize";
          runtime.dragHandle = handle;
          runtime.dragStartWorld = world;
          runtime.dragStartObj = { ...selBox };
          return;
        }
      }

      // Check box body
      for (let i = state.cropBoxes.length - 1; i >= 0; i--) {
        const b = state.cropBoxes[i];
        if (world.x >= b.x && world.x <= b.x + b.w && world.y >= b.y && world.y <= b.y + b.h) {
          if (e.shiftKey) {
            if (state.selectedCropIds.includes(b.id)) {
              state.selectedCropIds = state.selectedCropIds.filter((id) => id !== b.id);
            } else {
              state.selectedCropIds.push(b.id);
            }
            state.selectedCropId = b.id;
            updateInspectorUI();
            return;
          }

          if (!state.selectedCropIds.includes(b.id)) {
            state.selectedCropIds = [b.id];
          }
          state.selectedCropId = b.id;
          pushUndoSnapshot();
          runtime.isDragging = true;

          if (state.selectedCropIds.length > 1) {
            runtime.dragType = "multi-crop-move";
            runtime.dragStartWorld = world;
            runtime.dragStartObj = state.cropBoxes
              .filter((cb) => state.selectedCropIds.includes(cb.id))
              .map((cb) => ({ id: cb.id, x: cb.x, y: cb.y }));
          } else {
            runtime.dragType = "crop-move";
            runtime.dragStartWorld = world;
            runtime.dragStartObj = { ...b };
          }
          updateInspectorUI();
          return;
        }
      }

      // Left-click drag on empty area: Marquee Selection (ลากรวบหลายช่องหรือคลุมพื้นที่)
      state.selectedCropIds = [];
      state.selectedCropId = null;
      runtime.selectionRegion = null;
      runtime.isDragging = true;
      runtime.dragType = "marquee";
      runtime.dragStartWorld = world;
      runtime.marqueeRect = { x: world.x, y: world.y, w: 0, h: 0 };
      updateInspectorUI();
    } else {
      // RIG MODE
      if (state.tool === "pivot") {
        const selPart = state.parts.find((p) => p.id === state.selectedPartId);
        if (selPart) {
          const hit = hitTestRigPart(world.x, world.y);
          const targetPart = hit ? hit.part : selPart;
          state.selectedPartId = targetPart.id;
          if (targetPart.locked) {
            showToast(`🔒 "${targetPart.name}" ถูกล็อกอยู่ (ปลดล็อกก่อนแก้ Pivot)`);
            return;
          }

          const poseParts = getActivePoseParts();
          const tf = computeWorldTransforms(poseParts, false).get(targetPart.id);
          if (tf) {
            const dirCfg = state.directions[state.activeDirection];
            let cx = (world.x - dirCfg.offsetX) / (dirCfg.flipX ? -1 : 1);
            let cy = (world.y - dirCfg.offsetY) / (dirCfg.flipY ? -1 : 1);
            const drad = (-dirCfg.rotation * Math.PI) / 180;
            const rx = cx * Math.cos(drad) - cy * Math.sin(drad);
            const ry = cx * Math.sin(drad) + cy * Math.cos(drad);

            const dx = rx - tf.x;
            const dy = ry - tf.y;
            const cos = Math.cos(-tf.rotRad);
            const sin = Math.sin(-tf.rotRad);
            const lx = dx * cos - dy * sin;
            const ly = dx * sin + dy * cos;

            pushUndoSnapshot();
            targetPart.pivotX = Math.round(lx + targetPart.pivotX);
            targetPart.pivotY = Math.round(ly + targetPart.pivotY);
            // Keep visual position stable when moving pivot
            targetPart.posX = Math.round(targetPart.posX + lx);
            targetPart.posY = Math.round(targetPart.posY + ly);

            updateInspectorUI();
            scheduleSaveDraft();
            showToast(`ตั้งค่า Pivot (${targetPart.pivotX}, ${targetPart.pivotY}) สำหรับ ${targetPart.name}`);
          }
        }
        return;
      }

      // Check Selected Part Rotate Handle (↻) first
      const rotHit = hitTestSelectedRotateHandle(world.x, world.y);
      if (rotHit && !rotHit.part.locked) {
        pushUndoSnapshot();
        runtime.isDragging = true;
        runtime.dragType = "part-rotate";
        runtime.dragStartObj = {
          partId: rotHit.part.id,
          pivWorldX: rotHit.pivWorldX,
          pivWorldY: rotHit.pivWorldY,
          startAngle: Math.atan2(world.y - rotHit.pivWorldY, world.x - rotHit.pivWorldX),
          startRot: rotHit.part.rotation,
        };
        return;
      }

      // Check Face Features (allow dragging Eyes & Mouth directly on HEAD!)
      const faceHit = hitTestFaceFeature(world.x, world.y);
      if (faceHit) {
        pushUndoSnapshot();
        runtime.isDragging = true;
        runtime.dragType = faceHit.feature === "eye" ? "face-eye-move" : "face-mouth-move";
        runtime.dragStartWorld = world;
        runtime.dragStartObj = {
          offX: faceHit.feature === "eye" ? state.face.eyeOffsetX : state.face.mouthOffsetX,
          offY: faceHit.feature === "eye" ? state.face.eyeOffsetY : state.face.mouthOffsetY,
          headRotRad: faceHit.headRotRad,
        };
        return;
      }

      // Check Socket Nodes (allow dragging green diamond socket nodes!)
      const sockHit = hitTestSocketNode(world.x, world.y);
      if (sockHit) {
        pushUndoSnapshot();
        state.selectedSocketId = sockHit.socket.id;
        runtime.lastSelectedType = "socket";
        runtime.isDragging = true;
        runtime.dragType = "socket-move";
        runtime.dragStartWorld = world;
        runtime.dragStartObj = {
          offsetX: sockHit.socket.offsetX,
          offsetY: sockHit.socket.offsetY,
          parentRotRad: sockHit.parentTf.rotRad,
        };
        renderSocketsUI();
        return;
      }

      // Select & Move Part
      const hit = hitTestRigPart(world.x, world.y);
      if (hit) {
        state.selectedPartId = hit.part.id;
        runtime.lastSelectedType = "part";
        if (hit.part.locked) {
          refreshAllUI();
          showToast(`🔒 "${hit.part.name}" ถูกล็อกอยู่ (คลิกเลือกได้แต่ไม่ขยับ)`);
          return;
        }
        pushUndoSnapshot();
        runtime.isDragging = true;
        runtime.dragType = "part-move";
        runtime.dragStartWorld = world;
        runtime.dragStartObj = { posX: hit.part.posX, posY: hit.part.posY };
        refreshAllUI();
      } else {
        runtime.isDragging = true;
        runtime.dragType = "pan";
        runtime.dragStartScreen = { x: sx, y: sy };
        runtime.dragStartObj = { panX: state.view.panX, panY: state.view.panY };
      }
    }
  });

  window.addEventListener("mousemove", (e) => {
    const rect = el.mainCanvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const world = screenToWorld(sx, sy);

    if (sx >= 0 && sy >= 0 && sx <= rect.width && sy <= rect.height) {
      el.statusCoords.textContent = `Cursor: ${Math.round(world.x)}, ${Math.round(world.y)}`;
    }

    if (!runtime.isDragging) return;

    if (runtime.dragType === "pan") {
      state.view.panX = runtime.dragStartObj.panX + (sx - runtime.dragStartScreen.x);
      state.view.panY = runtime.dragStartObj.panY + (sy - runtime.dragStartScreen.y);
    } else if (runtime.dragType === "marquee") {
      const x = Math.min(runtime.dragStartWorld.x, world.x);
      const y = Math.min(runtime.dragStartWorld.y, world.y);
      const w = Math.abs(world.x - runtime.dragStartWorld.x);
      const h = Math.abs(world.y - runtime.dragStartWorld.y);
      runtime.marqueeRect = { x, y, w, h };

      const hits = state.cropBoxes.filter(
        (b) => b.x < x + w && b.x + b.w > x && b.y < y + h && b.y + b.h > y
      );
      state.selectedCropIds = hits.map((b) => b.id);
      state.selectedCropId = hits[0]?.id || null;
      updateInspectorUI();
    } else if (runtime.dragType === "multi-crop-move") {
      const dx = Math.round(world.x - runtime.dragStartWorld.x);
      const dy = Math.round(world.y - runtime.dragStartWorld.y);
      for (const orig of runtime.dragStartObj) {
        const box = state.cropBoxes.find((b) => b.id === orig.id);
        if (box) {
          box.x = orig.x + dx;
          box.y = orig.y + dy;
        }
      }
      updateInspectorUI();
    } else if (runtime.dragType === "pose-group-move") {
      const dx = Math.round(world.x - runtime.dragStartWorld.x);
      const dy = Math.round(world.y - runtime.dragStartWorld.y);
      for (const orig of runtime.dragStartObj.boxes) {
        const box = state.cropBoxes.find((b) => b.id === orig.id);
        if (box) {
          box.x = orig.x + dx;
          box.y = orig.y + dy;
        }
      }
      updateInspectorUI();
    } else if (runtime.dragType === "crop-move") {
      const box = state.cropBoxes.find((b) => b.id === state.selectedCropId);
      if (box) {
        let nx = Math.round(runtime.dragStartObj.x + (world.x - runtime.dragStartWorld.x));
        let ny = Math.round(runtime.dragStartObj.y + (world.y - runtime.dragStartWorld.y));
        runtime.activeSnapGuides = { x: [], y: [] };

        if (state.view.snapToPixels) {
          const tol = Math.max(4, 8 / state.view.zoom);
          const { xs, ys } = getSnapCandidates(box.id);

          // Snap left, right, or center X
          const snapL = findNearestSnap(nx, xs, tol);
          const snapR = findNearestSnap(nx + box.w, xs, tol);
          const snapCX = findNearestSnap(nx + box.w / 2, xs, tol);
          if (snapCX.matched !== null) {
            nx = Math.round(snapCX.value - box.w / 2);
            runtime.activeSnapGuides.x.push(snapCX.matched);
          } else if (snapL.matched !== null) {
            nx = snapL.value;
            runtime.activeSnapGuides.x.push(snapL.matched);
          } else if (snapR.matched !== null) {
            nx = snapR.value - box.w;
            runtime.activeSnapGuides.x.push(snapR.matched);
          }

          // Snap top, bottom, or center Y
          const snapT = findNearestSnap(ny, ys, tol);
          const snapB = findNearestSnap(ny + box.h, ys, tol);
          const snapCY = findNearestSnap(ny + box.h / 2, ys, tol);
          if (snapCY.matched !== null) {
            ny = Math.round(snapCY.value - box.h / 2);
            runtime.activeSnapGuides.y.push(snapCY.matched);
          } else if (snapT.matched !== null) {
            ny = snapT.value;
            runtime.activeSnapGuides.y.push(snapT.matched);
          } else if (snapB.matched !== null) {
            ny = snapB.value - box.h;
            runtime.activeSnapGuides.y.push(snapB.matched);
          }
        }

        box.x = nx;
        box.y = ny;
        updateInspectorUI();
      }
    } else if (runtime.dragType === "crop-resize") {
      const box = state.cropBoxes.find((b) => b.id === state.selectedCropId);
      if (box) {
        const dx = Math.round(world.x - runtime.dragStartWorld.x);
        const dy = Math.round(world.y - runtime.dragStartWorld.y);
        const o = runtime.dragStartObj;
        const h = runtime.dragHandle;
        runtime.activeSnapGuides = { x: [], y: [] };

        let x0 = o.x;
        let y0 = o.y;
        let x1 = o.x + o.w;
        let y1 = o.y + o.h;

        if (h.includes("e")) x1 = Math.max(x0 + 4, o.x + o.w + dx);
        if (h.includes("s")) y1 = Math.max(y0 + 4, o.y + o.h + dy);
        if (h.includes("w")) x0 = Math.min(x1 - 4, o.x + dx);
        if (h.includes("n")) y0 = Math.min(y1 - 4, o.y + dy);

        if (state.view.snapToPixels) {
          const tol = Math.max(4, 8 / state.view.zoom);
          const { xs, ys } = getSnapCandidates(box.id);

          if (h.includes("e")) {
            const s = findNearestSnap(x1, xs, tol);
            if (s.matched !== null && s.value - x0 >= 4) {
              x1 = s.value;
              runtime.activeSnapGuides.x.push(s.matched);
            }
          }
          if (h.includes("w")) {
            const s = findNearestSnap(x0, xs, tol);
            if (s.matched !== null && x1 - s.value >= 4) {
              x0 = s.value;
              runtime.activeSnapGuides.x.push(s.matched);
            }
          }
          if (h.includes("s")) {
            const s = findNearestSnap(y1, ys, tol);
            if (s.matched !== null && s.value - y0 >= 4) {
              y1 = s.value;
              runtime.activeSnapGuides.y.push(s.matched);
            }
          }
          if (h.includes("n")) {
            const s = findNearestSnap(y0, ys, tol);
            if (s.matched !== null && y1 - s.value >= 4) {
              y0 = s.value;
              runtime.activeSnapGuides.y.push(s.matched);
            }
          }
        }

        box.x = Math.round(x0);
        box.y = Math.round(y0);
        box.w = Math.max(4, Math.round(x1 - x0));
        box.h = Math.max(4, Math.round(y1 - y0));
        updateInspectorUI();
      }
    } else if (runtime.dragType === "face-eye-move" || runtime.dragType === "face-mouth-move") {
      const dirCfg = state.directions[state.activeDirection];
      const dx = (world.x - runtime.dragStartWorld.x) * (dirCfg.flipX ? -1 : 1);
      const dy = (world.y - runtime.dragStartWorld.y) * (dirCfg.flipY ? -1 : 1);
      const drad = (-dirCfg.rotation * Math.PI) / 180;
      const rdx = dx * Math.cos(drad) - dy * Math.sin(drad);
      const rdy = dx * Math.sin(drad) + dy * Math.cos(drad);
      const hRad = -(runtime.dragStartObj.headRotRad || 0);
      const lx = rdx * Math.cos(hRad) - rdy * Math.sin(hRad);
      const ly = rdx * Math.sin(hRad) + rdy * Math.cos(hRad);

      if (runtime.dragType === "face-eye-move") {
        state.face.eyeOffsetX = Math.round(runtime.dragStartObj.offX + lx);
        state.face.eyeOffsetY = Math.round(runtime.dragStartObj.offY + ly);
        if (el.eyeOffX) el.eyeOffX.value = state.face.eyeOffsetX;
        if (el.eyeOffY) el.eyeOffY.value = state.face.eyeOffsetY;
      } else {
        state.face.mouthOffsetX = Math.round(runtime.dragStartObj.offX + lx);
        state.face.mouthOffsetY = Math.round(runtime.dragStartObj.offY + ly);
        if (el.mouthOffX) el.mouthOffX.value = state.face.mouthOffsetX;
        if (el.mouthOffY) el.mouthOffY.value = state.face.mouthOffsetY;
      }
      if (el.eyeMouthGap) el.eyeMouthGap.value = state.face.mouthOffsetY - state.face.eyeOffsetY;
    } else if (runtime.dragType === "socket-move") {
      const sock = state.sockets.find((s) => s.id === state.selectedSocketId);
      if (sock) {
        const dirCfg = state.directions[state.activeDirection];
        let dx = (world.x - runtime.dragStartWorld.x) * (dirCfg.flipX ? -1 : 1);
        let dy = (world.y - runtime.dragStartWorld.y) * (dirCfg.flipY ? -1 : 1);
        const drad = (-dirCfg.rotation * Math.PI) / 180;
        const rdx = dx * Math.cos(drad) - dy * Math.sin(drad);
        const rdy = dx * Math.sin(drad) + dy * Math.cos(drad);

        // Rotate into parent part local coordinates
        const pRad = -(runtime.dragStartObj.parentRotRad || 0);
        const lx = rdx * Math.cos(pRad) - rdy * Math.sin(pRad);
        const ly = rdx * Math.sin(pRad) + rdy * Math.cos(pRad);

        sock.offsetX = Math.round(runtime.dragStartObj.offsetX + lx);
        sock.offsetY = Math.round(runtime.dragStartObj.offsetY + ly);
        el.sockOffX.value = sock.offsetX;
        el.sockOffY.value = sock.offsetY;
      }
    } else if (runtime.dragType === "part-rotate") {
      const part = state.parts.find((p) => p.id === runtime.dragStartObj.partId);
      if (part) {
        const curAngle = Math.atan2(
          world.y - runtime.dragStartObj.pivWorldY,
          world.x - runtime.dragStartObj.pivWorldX
        );
        const dirCfg = state.directions[state.activeDirection];
        const flipSign = (dirCfg.flipX ? -1 : 1) * (dirCfg.flipY ? -1 : 1);
        const deltaDeg = ((curAngle - runtime.dragStartObj.startAngle) * 180) / Math.PI;
        let newRot = runtime.dragStartObj.startRot + deltaDeg * flipSign;
        if (e.shiftKey) {
          newRot = Math.round(newRot / 15) * 15;
        } else {
          newRot = Math.round(newRot);
        }
        part.rotation = newRot;
        updateInspectorUI();
      }
    } else if (runtime.dragType === "part-move") {
      const part = state.parts.find((p) => p.id === state.selectedPartId);
      if (part) {
        const dirCfg = state.directions[state.activeDirection];
        const dx = (world.x - runtime.dragStartWorld.x) * (dirCfg.flipX ? -1 : 1);
        const dy = (world.y - runtime.dragStartWorld.y) * (dirCfg.flipY ? -1 : 1);
        let nx = Math.round(runtime.dragStartObj.posX + dx);
        let ny = Math.round(runtime.dragStartObj.posY + dy);

        // Symmetry snap for limbs & center parts when Snap mode is enabled
        if (state.view.snapToPixels) {
          const symTol = Math.max(8, 12 / state.view.zoom);
          const poseParts = getActivePoseParts();
          let counterpart = null;
          if (/L\.?\s*ARM|LEFT\s*ARM/i.test(part.name)) {
            counterpart = poseParts.find((p) => /R\.?\s*ARM|RIGHT\s*ARM/i.test(p.name));
          } else if (/R\.?\s*ARM|RIGHT\s*ARM/i.test(part.name)) {
            counterpart = poseParts.find((p) => /L\.?\s*ARM|LEFT\s*ARM/i.test(p.name));
          } else if (/L\.?\s*LEG|LEFT\s*LEG/i.test(part.name)) {
            counterpart = poseParts.find((p) => /R\.?\s*LEG|RIGHT\s*LEG/i.test(p.name));
          } else if (/R\.?\s*LEG|RIGHT\s*LEG/i.test(part.name)) {
            counterpart = poseParts.find((p) => /L\.?\s*LEG|LEFT\s*LEG/i.test(p.name));
          }

          if (counterpart) {
            if (Math.abs(ny - counterpart.posY) <= symTol) ny = counterpart.posY;
            if (Math.abs(nx - -counterpart.posX) <= symTol) nx = -counterpart.posX;
          } else if (/HEAD|BODY|TORSO/i.test(part.name)) {
            if (Math.abs(nx) <= symTol) nx = 0;
          }
        }

        part.posX = nx;
        part.posY = ny;
        updateInspectorUI();
      }
    }
  });

  window.addEventListener("mouseup", () => {
    if (runtime.isDragging) {
      const mrCopy = runtime.marqueeRect ? { ...runtime.marqueeRect } : null;
      runtime.isDragging = false;
      runtime.activeSnapGuides = { x: [], y: [] };
      runtime.marqueeRect = null;
      if (runtime.dragType !== "pan") {
        if (
          runtime.dragType === "crop-move" ||
          runtime.dragType === "multi-crop-move" ||
          runtime.dragType === "crop-resize" ||
          runtime.dragType === "pose-group-move"
        ) {
          renderCropGallery();
        }
        if (runtime.dragType === "marquee") {
          if (state.selectedCropIds.length > 0) {
            runtime.selectionRegion = null;
            showToast(`เลือกรวบ ${state.selectedCropIds.length} ช่องแล้ว (กด ⚡ เพื่อตัดเฉพาะที่เลือก หรือลากย้ายได้)`);
          } else if (mrCopy && mrCopy.w > 10 && mrCopy.h > 10) {
            runtime.selectionRegion = mrCopy;
            showToast("คลุมพื้นที่แล้ว! กด 🧩 หรือ ⚡ เพื่อตรวจจับและตัดอัตโนมัติในกรอบนี้");
          }
        }
        scheduleSaveDraft();
      }
      runtime.dragType = null;
    }
  });

  el.mainCanvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      if (e.shiftKey) {
        // Shift + Wheel = pan horizontally
        state.view.panX -= e.deltaY * 0.8;
        return;
      }
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 2) {
        // Trackpad horizontal two-finger pan
        state.view.panX -= e.deltaX;
        state.view.panY -= e.deltaY;
        return;
      }
      const rect = el.mainCanvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      const newZoom = Math.min(8, Math.max(0.15, state.view.zoom * factor));
      const worldBefore = screenToWorld(sx, sy);
      state.view.zoom = newZoom;
      state.view.panX = sx - worldBefore.x * newZoom;
      state.view.panY = sy - worldBefore.y * newZoom;
      el.zoomLabel.textContent = `${Math.round(state.view.zoom * 100)}%`;
    },
    { passive: false }
  );

  function focusOnAdjacentItem(step) {
    const cw = el.mainCanvas.width;
    const ch = el.mainCanvas.height;
    if (state.mode === "slice") {
      if (state.cropBoxes.length === 0) return;
      const idx = state.cropBoxes.findIndex((b) => b.id === state.selectedCropId);
      const nextIdx = (idx + step + state.cropBoxes.length) % state.cropBoxes.length;
      const box = state.cropBoxes[nextIdx];
      state.selectedCropId = box.id;
      state.selectedCropIds = [box.id];
      const cx = box.x + box.w / 2;
      const cy = box.y + box.h / 2;
      state.view.panX = cw / 2 - cx * state.view.zoom;
      state.view.panY = ch / 2 - cy * state.view.zoom;
      updateInspectorUI();
      renderCropGallery();
    } else {
      const poseParts = getActivePoseParts();
      if (poseParts.length === 0) return;
      const idx = poseParts.findIndex((p) => p.id === state.selectedPartId);
      const nextIdx = (idx + step + poseParts.length) % poseParts.length;
      const part = poseParts[nextIdx];
      state.selectedPartId = part.id;
      refreshAllUI();
    }
  }

  window.addEventListener("keydown", (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

    if (e.code === "Space") {
      runtime.spacePressed = true;
      el.mainCanvas.style.cursor = "grab";
    }
    if (e.key === "Delete") {
      e.preventDefault();
      deleteSelectedItem();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      performUndo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a" && state.mode === "slice") {
      e.preventDefault();
      state.selectedCropIds = state.cropBoxes.map((b) => b.id);
      state.selectedCropId = state.cropBoxes[0]?.id || null;
      updateInspectorUI();
      showToast(`เลือกทั้งหมด ${state.selectedCropIds.length} ช่องแล้ว`);
    }
    // Arrow keys to pan canvas
    const panStep = e.shiftKey ? 90 : 35;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      state.view.panX += panStep;
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      state.view.panX -= panStep;
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      state.view.panY += panStep;
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      state.view.panY -= panStep;
    } else if (e.key === "[") {
      focusOnAdjacentItem(-1);
    } else if (e.key === "]") {
      focusOnAdjacentItem(1);
    }
  });
  window.addEventListener("keyup", (e) => {
    if (e.code === "Space") {
      runtime.spacePressed = false;
      el.mainCanvas.style.cursor = "crosshair";
    }
  });

  // =========================================================
  // UI SYNCHRONIZATION & RENDERING LISTS
  // =========================================================
  function setMode(mode) {
    state.mode = mode;
    el.btnModeSlice.classList.toggle("active", mode === "slice");
    el.btnModeRig.classList.toggle("active", mode === "rig");
    if (el.btnToolPivot) {
      el.btnToolPivot.style.display = mode === "rig" ? "inline-flex" : "none";
      if (mode === "slice" && state.tool === "pivot") {
        state.tool = "select";
        document.querySelectorAll("[data-tool]").forEach((b) => b.classList.toggle("active", b.dataset.tool === "select"));
      }
    }
    fitCanvasToContent();
    updateInspectorUI();
  }

  function switchLeftTab(tabName) {
    document.querySelectorAll("[data-left-tab]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.leftTab === tabName);
    });
    document.querySelectorAll(".tab-content").forEach((sec) => {
      sec.classList.toggle("active", sec.id === `leftTab-${tabName}`);
    });
  }

  function renderDirectionButtons() {
    const dirs = state.directionMode === 4 ? DIRS_4 : DIRS_8;
    if (!dirs.includes(state.activeDirection)) {
      state.activeDirection = dirs[0];
    }
    el.btnDir4.classList.toggle("active", state.directionMode === 4);
    el.btnDir8.classList.toggle("active", state.directionMode === 8);

    el.directionButtons.innerHTML = "";
    for (const d of dirs) {
      const btn = document.createElement("button");
      btn.className = `dir-btn ${d === state.activeDirection ? "active" : ""}`;
      btn.textContent = d;
      btn.onclick = () => {
        state.activeDirection = d;
        renderDirectionButtons();
        updateDirectionInspector();
        scheduleSaveDraft();
      };
      el.directionButtons.appendChild(btn);
    }
    updateDirectionInspector();
  }

  function updateDirectionInspector() {
    const d = state.activeDirection;
    const cfg = state.directions[d];
    el.activeDirBadge.textContent = d;
    el.dirFlipX.checked = !!cfg.flipX;
    el.dirFlipY.checked = !!cfg.flipY;
    el.dirOffsetX.value = cfg.offsetX;
    el.dirOffsetY.value = cfg.offsetY;
    el.dirRotation.value = cfg.rotation;
  }

  function renderPoseSelector() {
    const poses = [...new Set(state.parts.map((p) => p.pose))];
    el.activePoseSelect.innerHTML = "";
    if (poses.length === 0) {
      const opt = document.createElement("option");
      opt.textContent = "No Poses";
      el.activePoseSelect.appendChild(opt);
      return;
    }
    const mixedOpt = document.createElement("option");
    mixedOpt.value = "__MIXED__";
    mixedOpt.textContent = "🔀 MIXED (รวมข้ามท่าที่ติ๊กเลือก)";
    mixedOpt.selected = state.activePose === "__MIXED__";
    el.activePoseSelect.appendChild(mixedOpt);

    if (state.activePose !== "__MIXED__" && !poses.includes(state.activePose)) {
      state.activePose = poses[0];
    }
    for (const pose of poses) {
      const opt = document.createElement("option");
      opt.value = pose;
      opt.textContent = pose;
      opt.selected = pose === state.activePose;
      el.activePoseSelect.appendChild(opt);
    }
  }

  function renderBoneTreeAndLayers() {
    const poseParts = getActivePoseParts();
    el.statusPartsCount.textContent = `Parts: ${poseParts.length} | Sockets: ${state.sockets.length}`;

    // Bone Tree
    el.boneTreeList.innerHTML = "";
    if (poseParts.length === 0) {
      el.boneTreeList.innerHTML = `<div class="empty-msg">ยังไม่มีชิ้นส่วน — กรุณา Slice ภาพก่อน</div>`;
    } else {
      const roots = poseParts.filter((p) => !p.parentId || !poseParts.some((x) => x.id === p.parentId));
      const appendNode = (part, depth) => {
        const row = document.createElement("div");
        row.className = `list-row ${part.id === state.selectedPartId ? "active" : ""}`;
        row.style.paddingLeft = `${8 + depth * 14}px`;
        row.innerHTML = `
          <div class="list-row-left">
            <span>${depth === 0 ? "🦴" : "↳"}</span>
            <span class="list-row-title">${part.locked ? "🔒 " : ""}${part.name}</span>
          </div>
          <span class="list-row-sub">Z:${part.zIndex}</span>
        `;
        row.onclick = () => {
          state.selectedPartId = part.id;
          setMode("rig");
          refreshAllUI();
        };
        el.boneTreeList.appendChild(row);
        const children = poseParts.filter((c) => c.parentId === part.id);
        for (const ch of children) appendNode(ch, depth + 1);
      };
      for (const r of roots) appendNode(r, 0);
    }

    // Layer Order (sorted highest Z first)
    el.layerList.innerHTML = "";
    if (poseParts.length === 0) {
      el.layerList.innerHTML = `<div class="empty-msg">ยังไม่มีชิ้นส่วน</div>`;
    } else {
      const sorted = [...poseParts].sort((a, b) => b.zIndex - a.zIndex);
      let dragSrcPartId = null;

      for (const p of sorted) {
        const row = document.createElement("div");
        row.className = `list-row ${p.id === state.selectedPartId ? "active" : ""}`;
        row.draggable = !p.locked;
        row.innerHTML = `
          <div class="list-row-left">
            <span class="drag-grip" style="opacity:${p.locked ? 0.25 : 1};" title="${p.locked ? "Layer นี้ถูกล็อกอยู่" : "ลากเพื่อสลับลำดับ Layer"}">⠿</span>
            <span class="list-row-title">${p.name}</span>
            <span class="list-row-sub">Z:${p.zIndex}</span>
          </div>
          <div class="layer-btns">
            <button class="btn btn-secondary btn-xs" data-lock="toggle" title="${p.locked ? "ปลดล็อก Layer นี้" : "ล็อก Layer นี้ไม่ให้ขยับ"}">${p.locked ? "🔒" : "🔓"}</button>
            <button class="btn btn-secondary btn-xs" data-z="up" title="เลื่อนขึ้น" ${p.locked ? "disabled" : ""}>▲</button>
            <button class="btn btn-secondary btn-xs" data-z="down" title="เลื่อนลง" ${p.locked ? "disabled" : ""}>▼</button>
          </div>
        `;

        row.addEventListener("dragstart", (e) => {
          dragSrcPartId = p.id;
          row.classList.add("dragging");
          e.dataTransfer.effectAllowed = "move";
        });
        row.addEventListener("dragend", () => {
          row.classList.remove("dragging");
          el.layerList.querySelectorAll(".list-row").forEach((r) => {
            r.classList.remove("drag-over-top", "drag-over-bottom");
          });
        });
        row.addEventListener("dragover", (e) => {
          e.preventDefault();
          if (!dragSrcPartId || dragSrcPartId === p.id) return;
          const rect = row.getBoundingClientRect();
          const isTop = e.clientY < rect.top + rect.height / 2;
          row.classList.toggle("drag-over-top", isTop);
          row.classList.toggle("drag-over-bottom", !isTop);
        });
        row.addEventListener("dragleave", () => {
          row.classList.remove("drag-over-top", "drag-over-bottom");
        });
        row.addEventListener("drop", (e) => {
          e.preventDefault();
          if (!dragSrcPartId || dragSrcPartId === p.id) return;
          const srcPart = sorted.find((item) => item.id === dragSrcPartId);
          if ((srcPart && srcPart.locked) || p.locked) {
            showToast("🔒 Layer นี้ถูกล็อกอยู่ ไม่สามารถสลับตำแหน่งได้");
            return;
          }
          pushUndoSnapshot();
          const rect = row.getBoundingClientRect();
          const insertBefore = e.clientY < rect.top + rect.height / 2;
          const fromIdx = sorted.findIndex((item) => item.id === dragSrcPartId);
          let toIdx = sorted.findIndex((item) => item.id === p.id);
          if (fromIdx === -1 || toIdx === -1) return;

          const [moved] = sorted.splice(fromIdx, 1);
          toIdx = sorted.findIndex((item) => item.id === p.id);
          sorted.splice(insertBefore ? toIdx : toIdx + 1, 0, moved);

          // Reassign clean descending Z-Index
          const total = sorted.length;
          sorted.forEach((item, idx) => {
            item.zIndex = total - idx;
          });
          refreshAllUI();
          scheduleSaveDraft();
        });

        row.onclick = (e) => {
          if (e.target.dataset.lock) {
            e.stopPropagation();
            pushUndoSnapshot();
            p.locked = !p.locked;
            refreshAllUI();
            scheduleSaveDraft();
            showToast(p.locked ? `🔒 ล็อก "${p.name}" ให้อยู่กับที่แล้ว` : `🔓 ปลดล็อก "${p.name}" แล้ว`);
            return;
          }
          if (e.target.dataset.z) {
            e.stopPropagation();
            if (p.locked) {
              showToast(`🔒 "${p.name}" ถูกล็อกอยู่`);
              return;
            }
            p.zIndex += e.target.dataset.z === "up" ? 1 : -1;
            refreshAllUI();
            scheduleSaveDraft();
            return;
          }
          state.selectedPartId = p.id;
          refreshAllUI();
        };
        el.layerList.appendChild(row);
      }
    }

    // Update socket parent dropdown
    el.newSocketParent.innerHTML = "";
    for (const p of poseParts) {
      const opt = document.createElement("option");
      opt.value = p.id;
      opt.textContent = p.name;
      el.newSocketParent.appendChild(opt);
    }
  }

  function renderSocketsUI() {
    el.socketList.innerHTML = "";
    if (state.sockets.length === 0) {
      el.socketList.innerHTML = `<div class="empty-msg">ยังไม่มี Socket Node</div>`;
      el.socketDetailCard.style.display = "none";
      return;
    }

    for (const sock of state.sockets) {
      const parent = state.parts.find((p) => p.id === sock.parentId);
      const row = document.createElement("div");
      row.className = `list-row ${sock.id === state.selectedSocketId ? "active" : ""}`;
      row.innerHTML = `
        <div class="list-row-left">
          <span>🛡️</span>
          <span class="list-row-title">${sock.name}</span>
        </div>
        <span class="list-row-sub">${parent ? parent.name : "?"} ${sock.img ? "✓" : ""}</span>
      `;
      row.onclick = () => {
        state.selectedSocketId = sock.id;
        runtime.lastSelectedType = "socket";
        renderSocketsUI();
      };
      el.socketList.appendChild(row);
    }

    const sel = state.sockets.find((s) => s.id === state.selectedSocketId);
    if (sel) {
      el.socketDetailCard.style.display = "block";
      el.selectedSocketLabel.textContent = `${sel.name}`;
      if (el.sockNameInput) el.sockNameInput.value = sel.name;
      if (el.sockNameSelect) {
        const presets = ["Head", "Body", "L Arm", "R Arm", "L Leg", "R Leg", "Tails/Wings"];
        el.sockNameSelect.value = presets.includes(sel.name) ? sel.name : "__custom__";
      }
      if (el.sockCategory) el.sockCategory.value = sel.category || "Weapon";
      if (el.sockParentSelect) {
        el.sockParentSelect.innerHTML = "";
        for (const p of getActivePoseParts()) {
          const opt = document.createElement("option");
          opt.value = p.id;
          opt.textContent = p.name;
          if (p.id === sel.parentId) opt.selected = true;
          el.sockParentSelect.appendChild(opt);
        }
      }
      el.sockOffX.value = sel.offsetX;
      el.sockOffY.value = sel.offsetY;
      el.sockRot.value = sel.rotation;
      el.sockScale.value = sel.scale;
      el.sockZ.value = sel.zOffset;
      el.sockFlipX.checked = !!sel.flipX;
    } else {
      el.socketDetailCard.style.display = "none";
    }
  }

  function renderCropGallery() {
    if (!el.cropGalleryList) return;
    el.cropGalleryCount.textContent = String(state.cropBoxes.length);
    el.cropGalleryList.innerHTML = "";

    if (state.cropBoxes.length === 0) {
      el.cropGalleryList.innerHTML = `<div class="empty-msg">ยังไม่มีกรอบตัด</div>`;
      return;
    }

    const roleOptions = [
      { value: "HEAD", label: "HEAD (หัว)" },
      { value: "BODY", label: "BODY (ลำตัว)" },
      { value: "L. ARM", label: "L. ARM (แขนซ้าย)" },
      { value: "RIGHT ARM", label: "RIGHT ARM (แขนขวา)" },
      { value: "LEFT LEG", label: "LEFT LEG (ขาซ้าย)" },
      { value: "RIGHT LEG", label: "RIGHT LEG (ขาขวา)" },
      { value: "TAIL", label: "TAIL (หาง)" },
      { value: "WING", label: "WING (ปีก)" },
      { value: "L. WING", label: "L. WING (ปีกซ้าย)" },
      { value: "R. WING", label: "R. WING (ปีกขวา)" },
      { value: "CAPE", label: "CAPE (ผ้าคลุม)" },
      { value: "EARS", label: "EARS (หู)" },
    ];

    for (const box of state.cropBoxes) {
      const item = document.createElement("div");
      const isIncluded = box.inAnim !== false;
      item.className = `crop-gallery-item ${box.id === state.selectedCropId ? "active" : ""}`;
      if (!isIncluded) item.style.opacity = "0.55";

      const chk = document.createElement("input");
      chk.type = "checkbox";
      chk.checked = isIncluded;
      chk.title = "ติ๊กเพื่อนำชิ้นนี้เข้าแอนิเมชัน / เอาออก";
      chk.addEventListener("click", (e) => e.stopPropagation());
      chk.addEventListener("change", async () => {
        pushUndoSnapshot();
        box.inAnim = chk.checked;
        if (!box.inAnim) {
          state.parts = state.parts.filter((p) => !(p.pose === box.pose && p.name === box.partName));
          refreshAllUI();
          showToast(`เอา ${box.pose}:${box.partName} ออกจากแอนิเมชันแล้ว`);
        } else {
          await extractSingleCropBoxToRig(box);
        }
        renderCropGallery();
        scheduleSaveDraft();
      });

      const thumbWrap = document.createElement("div");
      thumbWrap.className = "crop-thumb";
      if (state.sheetImg && box.w > 0 && box.h > 0) {
        const tc = document.createElement("canvas");
        tc.width = 40;
        tc.height = 40;
        const tg = tc.getContext("2d");
        const sc = Math.min(36 / box.w, 36 / box.h);
        const dw = box.w * sc;
        const dh = box.h * sc;
        tg.drawImage(
          state.sheetImg,
          box.x,
          box.y,
          box.w,
          box.h,
          (40 - dw) / 2,
          (40 - dh) / 2,
          dw,
          dh
        );
        thumbWrap.appendChild(tc);
      }

      const meta = document.createElement("div");
      meta.className = "crop-gallery-meta";
      const topRow = document.createElement("div");
      topRow.className = "crop-gallery-top";
      topRow.innerHTML = `<span>${box.pose}</span><span>${box.w}×${box.h}</span>`;

      const sel = document.createElement("select");
      let hasMatched = false;
      for (const optDef of roleOptions) {
        const opt = document.createElement("option");
        opt.value = optDef.value;
        opt.textContent = optDef.label;
        if (box.partName.toUpperCase() === optDef.value) {
          opt.selected = true;
          hasMatched = true;
        }
        sel.appendChild(opt);
      }
      if (!hasMatched) {
        const customOpt = document.createElement("option");
        customOpt.value = box.partName;
        customOpt.textContent = box.partName;
        customOpt.selected = true;
        sel.appendChild(customOpt);
      }
      const renameOpt = document.createElement("option");
      renameOpt.value = "__rename__";
      renameOpt.textContent = "✏️ Rename";
      sel.appendChild(renameOpt);

      sel.addEventListener("click", (e) => e.stopPropagation());
      sel.addEventListener("change", () => {
        if (sel.value === "__rename__") {
          openInputModal("✏️ Rename ชิ้นส่วน", "ตั้งชื่อชิ้นส่วนใหม่:", box.partName, (newName) => {
            pushUndoSnapshot();
            box.partName = newName;
            updateInspectorUI();
            renderCropGallery();
            scheduleSaveDraft();
            showToast(`เปลี่ยนชื่อเป็น "${box.partName}" แล้ว!`);
          });
          renderCropGallery();
          return;
        }
        pushUndoSnapshot();
        box.partName = sel.value;
        updateInspectorUI();
        scheduleSaveDraft();
      });

      meta.appendChild(topRow);
      meta.appendChild(sel);

      const placeBtn = document.createElement("button");
      placeBtn.className = "btn btn-accent btn-xs";
      placeBtn.textContent = "➕";
      placeBtn.title = "ส่งชิ้นนี้เข้าไปเรียงใน Rig View";
      placeBtn.addEventListener("click", async (e) => {
        e.stopPropagation();
        await extractSingleCropBoxToRig(box);
      });

      item.appendChild(chk);
      item.appendChild(thumbWrap);
      item.appendChild(meta);
      item.appendChild(placeBtn);

      item.addEventListener("click", () => {
        state.selectedCropId = box.id;
        updateInspectorUI();
        renderCropGallery();
      });

      item.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        openCropContextMenu(box, e.clientX, e.clientY);
      });

      el.cropGalleryList.appendChild(item);
    }
  }

  async function extractSingleCropBoxToRig(box) {
    if (!state.sheetImg || !box) return;
    const cw = Math.max(1, Math.round(box.w));
    const ch = Math.max(1, Math.round(box.h));
    const c = document.createElement("canvas");
    c.width = cw;
    c.height = ch;
    const g = c.getContext("2d");
    g.drawImage(state.sheetImg, box.x, box.y, box.w, box.h, 0, 0, cw, ch);

    const dataUrl = c.toDataURL("image/png");
    const img = await loadImageFromUrl(dataUrl);

    const pose = box.pose || "STAND";
    const partName = box.partName || "PART";

    // Remove existing part with same pose + name if replacing
    state.parts = state.parts.filter((p) => !(p.pose === pose && p.name === partName));

    const newPart = {
      id: uid("part"),
      name: partName,
      pose,
      width: cw,
      height: ch,
      pivotX: Math.round(cw / 2),
      pivotY: Math.round(ch / 2),
      posX: 0,
      posY: 0,
      rotation: 0,
      zIndex: state.parts.length + 1,
      flipX: false,
      flipY: false,
      parentId: null,
      dataUrl,
      img,
    };

    state.parts.push(newPart);
    state.activePose = pose;
    state.selectedPartId = newPart.id;

    // Guess pivot & parent for the newly added part without resetting existing parts
    const n = newPart.name.toUpperCase();
    if (n.includes("HEAD")) {
      newPart.pivotX = Math.round(cw * 0.5);
      newPart.pivotY = Math.round(ch * 0.85);
    } else if (n.includes("BODY") || n.includes("TORSO")) {
      newPart.pivotX = Math.round(cw * 0.5);
      newPart.pivotY = Math.round(ch * 0.5);
    } else if (n.includes("ARM")) {
      newPart.pivotX = Math.round(cw * 0.5);
      newPart.pivotY = Math.round(ch * 0.18);
    } else if (n.includes("LEG")) {
      newPart.pivotX = Math.round(cw * 0.5);
      newPart.pivotY = Math.round(ch * 0.15);
    } else if (n.includes("L. WING") || n.includes("L WING") || n.includes("LEFT WING")) {
      newPart.pivotX = Math.round(cw * 0.85);
      newPart.pivotY = Math.round(ch * 0.5);
    } else if (n.includes("WING")) {
      newPart.pivotX = Math.round(cw * 0.15);
      newPart.pivotY = Math.round(ch * 0.5);
    } else if (n.includes("TAIL")) {
      newPart.pivotX = Math.round(cw * 0.15);
      newPart.pivotY = Math.round(ch * 0.5);
    }

    const poseParts = state.parts.filter((p) => p.pose === pose);
    const body =
      poseParts.find((p) => p.name.toUpperCase().includes("BODY")) ||
      poseParts.find((p) => p.name.toUpperCase().includes("TORSO"));
    if (body && body.id !== newPart.id) {
      newPart.parentId = body.id;
      const bw = body.width;
      const bh = body.height;
      if (n.includes("HEAD")) {
        newPart.posX = 0;
        newPart.posY = Math.round(-bh * 0.45);
        newPart.zIndex = 7;
      } else if (n.includes("L.") || n.includes("LEFT ARM") || n.includes("L ARM")) {
        newPart.posX = Math.round(-bw * 0.48);
        newPart.posY = Math.round(-bh * 0.28);
        newPart.zIndex = 3;
      } else if (n.includes("RIGHT ARM") || n.includes("R. ARM") || n.includes("R ARM")) {
        newPart.posX = Math.round(bw * 0.48);
        newPart.posY = Math.round(-bh * 0.28);
        newPart.zIndex = 8;
      } else if (n.includes("LEFT LEG") || n.includes("L. LEG") || n.includes("L LEG")) {
        newPart.posX = Math.round(-bw * 0.25);
        newPart.posY = Math.round(bh * 0.42);
        newPart.zIndex = 2;
      } else if (n.includes("RIGHT LEG") || n.includes("R. LEG") || n.includes("R LEG")) {
        newPart.posX = Math.round(bw * 0.25);
        newPart.posY = Math.round(bh * 0.42);
        newPart.zIndex = 4;
      } else if (n.includes("L. WING") || n.includes("L WING") || n.includes("LEFT WING")) {
        newPart.posX = Math.round(-bw * 0.35);
        newPart.posY = Math.round(-bh * 0.18);
        newPart.zIndex = 1;
      } else if (n.includes("WING")) {
        newPart.posX = Math.round(bw * 0.35);
        newPart.posY = Math.round(-bh * 0.18);
        newPart.zIndex = 1;
      } else if (n.includes("TAIL")) {
        newPart.posX = Math.round(-bw * 0.45);
        newPart.posY = Math.round(bh * 0.25);
        newPart.zIndex = 1;
      }
    }

    refreshAllUI();
    renderAll();
    scheduleSaveDraft();
    showToast(`ส่ง ${pose}:${partName} เข้าสู่ Rig เพื่อเรียงแล้ว!`);
  }

  function updateInspectorUI() {
    if (state.mode === "slice") {
      el.partInspector.style.display = "none";
      const box = state.cropBoxes.find((b) => b.id === state.selectedCropId);
      if (!box) {
        el.inspectorEmpty.style.display = "block";
        el.cropInspector.style.display = "none";
        el.statusSelection.textContent = "Selected: None";
        return;
      }
      el.inspectorEmpty.style.display = "none";
      el.cropInspector.style.display = "flex";
      el.cropPoseInput.value = box.pose;
      el.cropPartInput.value = box.partName;
      el.cropX.value = box.x;
      el.cropY.value = box.y;
      el.cropW.value = box.w;
      el.cropH.value = box.h;
      el.statusSelection.textContent = `Crop: ${box.pose}:${box.partName} (${box.w}×${box.h})`;
    } else {
      el.cropInspector.style.display = "none";
      const part = state.parts.find((p) => p.id === state.selectedPartId);
      if (!part) {
        el.inspectorEmpty.style.display = "block";
        el.partInspector.style.display = "none";
        el.statusSelection.textContent = "Selected: None";
        return;
      }
      el.inspectorEmpty.style.display = "none";
      el.partInspector.style.display = "flex";
      el.partNameInput.value = part.name;
      el.partPivotX.value = part.pivotX;
      el.partPivotY.value = part.pivotY;
      el.partPosX.value = part.posX;
      el.partPosY.value = part.posY;
      el.partRot.value = part.rotation;
      el.partZIndex.value = part.zIndex;
      el.partFlipX.checked = !!part.flipX;
      el.partFlipY.checked = !!part.flipY;
      if (el.partLocked) el.partLocked.checked = !!part.locked;

      el.partParentSelect.innerHTML = `<option value="">(Root / None)</option>`;
      for (const candidate of getActivePoseParts()) {
        if (candidate.id === part.id) continue;
        const opt = document.createElement("option");
        opt.value = candidate.id;
        opt.textContent = candidate.name;
        opt.selected = candidate.id === part.parentId;
        el.partParentSelect.appendChild(opt);
      }

      el.statusSelection.textContent = `Part: ${part.name} | Pivot(${part.pivotX},${part.pivotY})`;
    }
  }

  function refreshAllUI() {
    el.projectNameInput.value = state.projectName;
    renderDirectionButtons();
    renderPoseSelector();
    renderBoneTreeAndLayers();
    renderSocketsUI();
    renderCropGallery();
    renderPoseSetsUI();
    updateInspectorUI();
  }

  function renderAll() {
    renderMainCanvas();
    renderAnimPreviewCanvas();
  }

  // =========================================================
  // EXPORT / IMPORT JSON & GAME LOADER SNIPPET
  // =========================================================
  function buildExportPayload() {
    return {
      schema: "modular-sprite-rig-v1",
      exportedAt: new Date().toISOString(),
      projectName: state.projectName,
      directionMode: state.directionMode,
      activePose: state.activePose,
      directions: state.directions,
      parts: state.parts.map(({ img, ...rest }) => rest),
      sockets: state.sockets.map(({ img, ...rest }) => rest),
      face: {
        ...state.face,
        eyeOpenImg: undefined,
        eyeClosedImg: undefined,
        mouthClosedImg: undefined,
        mouthHalfImg: undefined,
        mouthOpenImg: undefined,
      },
    };
  }

  function exportJsonFile() {
    if (state.parts.length === 0) {
      showToast("ยังไม่มีชิ้นส่วนให้ Export (กรุณา Slice ภาพก่อน)");
      return;
    }
    const payload = buildExportPayload();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${state.projectName || "character_rig"}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Export ไฟล์ JSON สำเร็จ!");
  }

  // =========================================================
  // PURE-JS ANIMATED GIF89a EXPORTER (OFFLINE / GITHUB PAGES)
  // =========================================================
  function encodeGif89a(framesRgba, width, height, delayCs = 6) {
    const out = [];
    const writeBytes = (arr) => { for (let i = 0; i < arr.length; i++) out.push(arr[i]); };
    const writeStr = (s) => { for (let i = 0; i < s.length; i++) out.push(s.charCodeAt(i)); };
    const write16 = (v) => { out.push(v & 0xff, (v >> 8) & 0xff); };

    // Header
    writeStr("GIF89a");
    write16(width);
    write16(height);
    out.push(0xf7, 216, 0); // Global Color Table flag=1, 8-bit color, 256 entries, bg=216

    // 256-entry Global Color Table: 216 (6x6x6) RGB colors + transparent(216) + padding
    for (let r = 0; r < 6; r++) {
      for (let g = 0; g < 6; g++) {
        for (let b = 0; b < 6; b++) {
          out.push(r * 51, g * 51, b * 51);
        }
      }
    }
    for (let i = 216; i < 256; i++) {
      out.push(13, 17, 23);
    }

    // Netscape 2.0 Application Extension for infinite looping
    writeBytes([0x21, 0xff, 0x0b]);
    writeStr("NETSCAPE2.0");
    writeBytes([0x03, 0x01, 0x00, 0x00, 0x00]);

    const lzwEncode = (indexedPixels) => {
      const minCodeSize = 8;
      const clearCode = 256;
      const eoiCode = 257;
      let codeSize = 9;
      let nextCode = 258;
      let dict = new Map();

      const resetDict = () => {
        dict = new Map();
        for (let i = 0; i < 256; i++) dict.set(String(i), i);
        codeSize = 9;
        nextCode = 258;
      };
      resetDict();

      const bytes = [];
      let bitBuf = 0;
      let bitCnt = 0;
      const emit = (code) => {
        bitBuf |= code << bitCnt;
        bitCnt += codeSize;
        while (bitCnt >= 8) {
          bytes.push(bitBuf & 0xff);
          bitBuf >>= 8;
          bitCnt -= 8;
        }
      };

      emit(clearCode);
      let cur = String(indexedPixels[0]);
      for (let i = 1; i < indexedPixels.length; i++) {
        const k = String(indexedPixels[i]);
        const combined = cur + "," + k;
        if (dict.has(combined)) {
          cur = combined;
        } else {
          emit(dict.get(cur));
          if (nextCode < 4096) {
            dict.set(combined, nextCode++);
            if (nextCode > (1 << codeSize) && codeSize < 12) codeSize++;
          } else {
            emit(clearCode);
            resetDict();
          }
          cur = k;
        }
      }
      emit(dict.get(cur));
      emit(eoiCode);
      if (bitCnt > 0) bytes.push(bitBuf & 0xff);
      return { minCodeSize, bytes };
    };

    for (const rgba of framesRgba) {
      // Quantize RGBA -> 6x6x6 palette index (216 = transparent)
      const indexed = new Uint8Array(width * height);
      for (let i = 0; i < width * height; i++) {
        const o = i * 4;
        if (rgba[o + 3] < 128) {
          indexed[i] = 216;
        } else {
          const r = Math.round(rgba[o] / 51);
          const g = Math.round(rgba[o + 1] / 51);
          const b = Math.round(rgba[o + 2] / 51);
          indexed[i] = r * 36 + g * 6 + b;
        }
      }

      // Graphic Control Extension (disposal=2 restore bg, transparent=1, index=216)
      writeBytes([0x21, 0xf9, 0x04, 0x09]);
      write16(delayCs);
      writeBytes([216, 0x00]);

      // Image Descriptor
      out.push(0x2c);
      write16(0);
      write16(0);
      write16(width);
      write16(height);
      out.push(0x00);

      const { minCodeSize, bytes } = lzwEncode(indexed);
      out.push(minCodeSize);
      for (let pos = 0; pos < bytes.length; pos += 255) {
        const chunk = bytes.slice(pos, pos + 255);
        out.push(chunk.length);
        writeBytes(chunk);
      }
      out.push(0x00); // Block Terminator
    }

    out.push(0x3b); // GIF Trailer
    return new Uint8Array(out);
  }

  function exportAnimatedGif() {
    if (getActivePoseParts().length === 0) {
      showToast("ยังไม่มีชิ้นส่วนใน Rig View สำหรับ Export GIF (กรุณา Slice ก่อน)");
      return;
    }

    const size = 200;
    const frameCount = 20;
    const off = document.createElement("canvas");
    off.width = size;
    off.height = size;
    const g = off.getContext("2d");

    const savedTime = state.anim.time;
    const frames = [];
    const durationSec = 1.2 / Math.max(0.2, state.anim.speed);

    for (let f = 0; f < frameCount; f++) {
      state.anim.time = (f / frameCount) * durationSec * state.anim.speed;
      g.clearRect(0, 0, size, size);
      renderCharacterRig(g, size / 2, size / 2 + 8, state.anim.zoom || 1.0, true, false);
      frames.push(g.getImageData(0, 0, size, size).data);
    }
    state.anim.time = savedTime;

    const delayCs = Math.max(3, Math.round((durationSec / frameCount) * 100));
    const gifBytes = encodeGif89a(frames, size, size, delayCs);
    const blob = new Blob([gifBytes], { type: "image/gif" });
    const fileName = `${state.projectName || "character"}_${state.anim.preset}.gif`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Export GIF (${state.anim.preset}) ลงเครื่องสำเร็จ!`);
  }

  // =========================================================
  // INDEXEDDB LOCAL PROJECTS + OPTIONAL GITHUB SYNC
  // =========================================================
  const IDB_NAME = "Deaw2DAnimatorDB";
  const IDB_STORE = "projects";

  function openProjectDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: "id" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbSaveProject(record) {
    const db = await openProjectDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function idbListProjects() {
    const db = await openProjectDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbDeleteProject(id) {
    const db = await openProjectDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function getGhConfig() {
    const repo = (el.ghRepoInput?.value || "nongdeaw18/deaw-2d-animator").trim();
    const branch = (el.ghBranchInput?.value || "main").trim();
    const token = (el.ghTokenInput?.value || "").trim();
    localStorage.setItem(GH_CONFIG_KEY, JSON.stringify({ repo, branch, token }));
    return { repo, branch, token };
  }

  async function uploadBase64ToGitHub(repoPath, base64Content, commitMsg) {
    const { repo, branch, token } = getGhConfig();
    if (!token) throw new Error("กรุณากรอก GitHub Token ก่อนบันทึก");
    const apiUrl = `https://api.github.com/repos/${repo}/contents/${repoPath}`;
    const headers = {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
    };

    let sha = null;
    const checkRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(branch)}`, { headers });
    if (checkRes.ok) {
      const existing = await checkRes.json();
      sha = existing.sha || null;
    }

    const body = { message: commitMsg, content: base64Content, branch };
    if (sha) body.sha = sha;

    const putRes = await fetch(apiUrl, {
      method: "PUT",
      headers,
      body: JSON.stringify(body),
    });
    if (!putRes.ok) {
      const errTxt = await putRes.text();
      throw new Error(`GitHub ${putRes.status}: ${errTxt.slice(0, 120)}`);
    }
    return putRes.json();
  }

  function buildFullProjectSnapshot() {
    return {
      ...buildExportPayload(),
      sheetDataUrl: state.sheetDataUrl,
      cropBoxes: state.cropBoxes,
      mode: state.mode,
      slicer: {
        rows: el.sliceRows.value,
        cols: el.sliceCols.value,
        rowLabels: el.rowLabelsInput.value,
        colLabels: el.colLabelsInput.value,
        padding: el.slicePadding.value,
        alphaThreshold: el.alphaThreshold.value,
        includeText: !!(el.chkIncludeText && el.chkIncludeText.checked),
      },
    };
  }

  async function refreshGitHubProjectList() {
    el.ghFileList.innerHTML = `<div class="empty-msg">กำลังโหลดรายการโปรเจกต์...</div>`;

    let localRecords = [];
    try {
      localRecords = await idbListProjects();
      localRecords.sort((a, b) => new Date(b.savedAt) - new Date(a.savedAt));
    } catch {
      localRecords = [];
    }

    const { repo, branch, token } = getGhConfig();
    const ghItems = [];
    if (token || repo) {
      const headers = { Accept: "application/vnd.github+json" };
      if (token) headers.Authorization = `Bearer ${token}`;
      const folders = [
        { path: "projects/in_progress", label: "กำลังทำ (GitHub)", icon: "🟡" },
        { path: "projects/completed", label: "เสร็จแล้ว (GitHub)", icon: "🟢" },
      ];
      for (const f of folders) {
        try {
          const res = await fetch(
            `https://api.github.com/repos/${repo}/contents/${f.path}?ref=${encodeURIComponent(branch)}`,
            { headers }
          );
          if (!res.ok) continue;
          const files = await res.json();
          if (Array.isArray(files)) {
            for (const file of files) {
              if (file.name.endsWith(".json")) {
                ghItems.push({ ...file, folderLabel: f.label, icon: f.icon });
              }
            }
          }
        } catch {
          // ignore
        }
      }
    }

    el.ghFileList.innerHTML = "";
    if (localRecords.length === 0 && ghItems.length === 0) {
      el.ghFileList.innerHTML = `<div class="empty-msg">ยังไม่มีโปรเจกต์ที่บันทึกไว้ (ตั้งชื่อแล้วกด 💾 Save Project ได้เลย)</div>`;
      return;
    }

    for (const rec of localRecords) {
      const row = document.createElement("div");
      row.className = "list-row";
      const isWip = rec.status !== "completed";
      const dateStr = rec.savedAt ? new Date(rec.savedAt).toLocaleString("th-TH") : "";
      row.innerHTML = `
        <div class="list-row-left">
          <span>${isWip ? "🟡" : "🟢"}</span>
          <span class="list-row-title">${rec.name}</span>
          <span class="list-row-sub">(${isWip ? "กำลังทำ" : "เสร็จแล้ว"} • ${dateStr})</span>
        </div>
        <div class="layer-btns">
          <button class="btn btn-accent btn-xs" data-act="load">📂 โหลด</button>
          <button class="btn btn-danger btn-xs" data-act="del">🗑️</button>
        </div>
      `;
      row.onclick = async (e) => {
        if (e.target.dataset.act === "del") {
          e.stopPropagation();
          await idbDeleteProject(rec.id);
          await refreshGitHubProjectList();
          showToast(`ลบโปรเจกต์ "${rec.name}" แล้ว`);
          return;
        }
        await applySerializedProject(rec.data, true);
        el.githubModal.hidden = true;
      };
      el.ghFileList.appendChild(row);
    }

    for (const f of ghItems) {
      const displayName = f.name.replace(/_(WIP|FINAL)\.json$/i, "");
      const row = document.createElement("div");
      row.className = "list-row";
      row.innerHTML = `
        <div class="list-row-left">
          <span>${f.icon}</span>
          <span class="list-row-title">${displayName}</span>
          <span class="list-row-sub">(${f.folderLabel})</span>
        </div>
        <button class="btn btn-accent btn-xs">📂 โหลด</button>
      `;
      row.onclick = async () => {
        try {
          showToast(`กำลังโหลด ${f.name} จาก GitHub...`);
          const res = await fetch(f.download_url);
          const json = await res.json();
          await applySerializedProject(json, true);
          el.githubModal.hidden = true;
        } catch (err) {
          showToast(`โหลดไฟล์ไม่สำเร็จ: ${err.message}`);
        }
      };
      el.ghFileList.appendChild(row);
    }
  }

  async function applySerializedProject(data, showNotice = true) {
    state.projectName = data.projectName || "HeroCharacter_01";
    state.directionMode = data.directionMode === 8 ? 8 : 4;
    state.activeDirection = data.activeDirection || "S";
    state.directions = { ...createDefaultDirections(), ...(data.directions || {}) };
    state.activePose = data.activePose || "STAND";

    if (data.sheetDataUrl) {
      state.sheetDataUrl = data.sheetDataUrl;
      state.sheetImg = await loadImageFromUrl(data.sheetDataUrl);
      buildSheetPixelCache();
      el.sheetInfo.textContent = `ขนาดภาพ: ${state.sheetImg.width} × ${state.sheetImg.height} px`;
      el.canvasHint.style.display = "none";
    }

    state.cropBoxes = Array.isArray(data.cropBoxes) ? data.cropBoxes : [];
    state.selectedCropId = state.cropBoxes[0]?.id || null;

    state.parts = [];
    for (const p of data.parts || []) {
      const img = p.dataUrl ? await loadImageFromUrl(p.dataUrl) : null;
      state.parts.push({ ...p, img });
    }
    state.selectedPartId = state.parts[0]?.id || null;

    state.sockets = [];
    for (const s of data.sockets || []) {
      const img = s.dataUrl ? await loadImageFromUrl(s.dataUrl) : null;
      state.sockets.push({ ...s, img });
    }
    state.selectedSocketId = state.sockets[0]?.id || null;

    if (data.face) {
      state.face = { ...state.face, ...data.face };
      state.face.eyeOpenImg = state.face.eyeOpenUrl ? await loadImageFromUrl(state.face.eyeOpenUrl) : null;
      state.face.eyeClosedImg = state.face.eyeClosedUrl ? await loadImageFromUrl(state.face.eyeClosedUrl) : null;
      state.face.mouthClosedImg = state.face.mouthClosedUrl ? await loadImageFromUrl(state.face.mouthClosedUrl) : null;
      state.face.mouthHalfImg = state.face.mouthHalfUrl ? await loadImageFromUrl(state.face.mouthHalfUrl) : null;
      state.face.mouthOpenImg = state.face.mouthOpenUrl ? await loadImageFromUrl(state.face.mouthOpenUrl) : null;
    }

    if (state.parts.length > 0 && !data.mode) {
      setMode("rig");
    } else if (data.mode) {
      setMode(data.mode);
    }

    refreshAllUI();
    fitCanvasToContent();
    if (showNotice) showToast("Import โปรเจกต์ JSON สำเร็จ!");
  }

  function generateGameLoaderSnippet() {
    return `// 2D Modular Sprite Rig Loader for HTML5 Canvas / GitHub Pages
class ModularCharacterRig {
  constructor(rigJson) {
    this.data = rigJson;
    this.images = new Map();
    this.pose = rigJson.activePose || "STAND";
    this.direction = "S";
  }

  async loadAssets() {
    const loadImg = (url) => new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = rej;
      img.src = url;
    });
    for (const part of this.data.parts) {
      if (part.dataUrl) this.images.set(part.id, await loadImg(part.dataUrl));
    }
    for (const sock of (this.data.sockets || [])) {
      if (sock.dataUrl) this.images.set(sock.id, await loadImg(sock.dataUrl));
    }
  }

  draw(ctx, worldX, worldY, scale = 1) {
    const parts = this.data.parts.filter(p => p.pose === this.pose);
    const partMap = new Map(parts.map(p => [p.id, p]));
    const tfCache = new Map();

    const resolve = (id) => {
      if (tfCache.has(id)) return tfCache.get(id);
      const p = partMap.get(id);
      if (!p) return { x: 0, y: 0, rot: 0 };
      const rad = (p.rotation * Math.PI) / 180;
      let tf = { x: p.posX, y: p.posY, rot: rad };
      if (p.parentId && partMap.has(p.parentId)) {
        const parent = resolve(p.parentId);
        const c = Math.cos(parent.rot), s = Math.sin(parent.rot);
        tf = {
          x: parent.x + p.posX * c - p.posY * s,
          y: parent.y + p.posX * s + p.posY * c,
          rot: parent.rot + rad
        };
      }
      tfCache.set(id, tf);
      return tf;
    };

    const dir = (this.data.directions && this.data.directions[this.direction]) || {};
    ctx.save();
    ctx.translate(worldX + (dir.offsetX || 0), worldY + (dir.offsetY || 0));
    ctx.scale(scale * (dir.flipX ? -1 : 1), scale * (dir.flipY ? -1 : 1));
    ctx.rotate(((dir.rotation || 0) * Math.PI) / 180);

    const queue = parts.map(p => ({ kind: "part", z: p.zIndex, p, tf: resolve(p.id) }));
    for (const s of (this.data.sockets || [])) {
      const pTf = tfCache.get(s.parentId);
      const p = partMap.get(s.parentId);
      if (!pTf || !this.images.has(s.id)) continue;
      const c = Math.cos(pTf.rot), sn = Math.sin(pTf.rot);
      queue.push({
        kind: "socket",
        z: (p ? p.zIndex : 5) + (s.zOffset || 0.5),
        s,
        tf: { x: pTf.x + s.offsetX * c - s.offsetY * sn, y: pTf.y + s.offsetX * sn + s.offsetY * c, rot: pTf.rot + (s.rotation * Math.PI) / 180 }
      });
    }

    queue.sort((a, b) => a.z - b.z);
    for (const item of queue) {
      ctx.save();
      ctx.translate(item.tf.x, item.tf.y);
      ctx.rotate(item.tf.rot);
      if (item.kind === "part") {
        const p = item.p;
        ctx.scale(p.flipX ? -1 : 1, p.flipY ? -1 : 1);
        ctx.drawImage(this.images.get(p.id), -p.pivotX, -p.pivotY, p.width, p.height);
      } else {
        const s = item.s;
        const img = this.images.get(s.id);
        ctx.scale((s.flipX ? -1 : 1) * s.scale, s.scale);
        ctx.drawImage(img, -img.width / 2, -img.height / 2);
      }
      ctx.restore();
    }
    ctx.restore();
  }
}

// Usage:
// const res = await fetch("./${state.projectName || "HeroCharacter_01"}.json");
// const rig = new ModularCharacterRig(await res.json());
// await rig.loadAssets();
// rig.draw(ctx, 200, 200, 1.5);`;
  }

  // =========================================================
  // EVENT LISTENERS WIRING
  // =========================================================
  function bindEvents() {
    el.projectNameInput.addEventListener("input", () => {
      state.projectName = el.projectNameInput.value;
      scheduleSaveDraft();
    });

    // Left Tabs
    document.querySelectorAll("[data-left-tab]").forEach((btn) => {
      btn.addEventListener("click", () => switchLeftTab(btn.dataset.leftTab));
    });

    // Mode & Tools
    el.btnDeleteSelected.addEventListener("click", deleteSelectedItem);
    el.btnUndo.addEventListener("click", performUndo);
    el.btnCopyLayerStyle.addEventListener("click", (e) => {
      const part = state.parts.find((p) => p.id === state.selectedPartId);
      if (!part) {
        showToast("กรุณาเลือก Layer/Part ในโหมด Rig ก่อน");
        return;
      }
      if (!runtime.copiedLayerStyle || e.shiftKey || runtime.copiedLayerStyle.sourceId === part.id) {
        runtime.copiedLayerStyle = {
          sourceId: part.id,
          pivotX: part.pivotX,
          pivotY: part.pivotY,
          posX: part.posX,
          posY: part.posY,
          rotation: part.rotation,
          zIndex: part.zIndex,
          flipX: part.flipX,
          flipY: part.flipY,
        };
        el.btnCopyLayerStyle.textContent = "📥";
        el.btnCopyLayerStyle.classList.add("btn-accent");
        el.btnCopyLayerStyle.title = `Paste Style จาก ${part.name} (Shift+คลิก เพื่อ Copy ชิ้นอื่น)`;
        showToast(`Copy Style ของ "${part.name}" แล้ว! เลือกชิ้นอื่นแล้วกด 📥 เพื่อวาง`);
      } else {
        pushUndoSnapshot();
        const st = runtime.copiedLayerStyle;
        part.pivotX = st.pivotX;
        part.pivotY = st.pivotY;
        part.posX = st.posX;
        part.posY = st.posY;
        part.rotation = st.rotation;
        part.zIndex = st.zIndex;
        part.flipX = st.flipX;
        part.flipY = st.flipY;
        refreshAllUI();
        scheduleSaveDraft();
        showToast(`วาง Style ลงบน "${part.name}" สำเร็จ! (Shift+คลิก 📋 เพื่อ Copy ใหม่)`);
      }
    });

    el.btnCopyLayerOrder.addEventListener("click", () => {
      const poseParts = getActivePoseParts();
      if (poseParts.length === 0) {
        showToast("ไม่มี Layer ในท่านี้ให้คัดลอก");
        return;
      }
      const orderMap = {};
      for (const p of poseParts) {
        orderMap[p.name.toUpperCase()] = p.zIndex;
      }
      runtime.copiedLayerOrder = {
        sourcePose: state.activePose,
        orderMap,
      };
      showToast(`คัดลอกลำดับ Layer Order ของ "${state.activePose}" แล้ว!`);
    });

    const applyLayerOrderToPose = (targetPose) => {
      if (!runtime.copiedLayerOrder) return 0;
      const targetParts = state.parts.filter((p) => p.pose === targetPose);
      let count = 0;
      for (const p of targetParts) {
        const z = runtime.copiedLayerOrder.orderMap[p.name.toUpperCase()];
        if (typeof z === "number") {
          p.zIndex = z;
          count++;
        }
      }
      return count;
    };

    el.btnPasteLayerOrder.addEventListener("click", () => {
      if (!runtime.copiedLayerOrder) {
        showToast("กรุณากด 📋 Copy ที่ Layer Order ก่อน");
        return;
      }
      pushUndoSnapshot();
      const count = applyLayerOrderToPose(state.activePose);
      refreshAllUI();
      scheduleSaveDraft();
      showToast(`วางลำดับ Layer Order ลง "${state.activePose}" (${count} ชิ้น) แล้ว!`);
    });

    el.btnPasteLayerOrderAll.addEventListener("click", () => {
      if (!runtime.copiedLayerOrder) {
        showToast("กรุณากด 📋 Copy ที่ Layer Order ก่อน");
        return;
      }
      pushUndoSnapshot();
      const poses = [...new Set(state.parts.map((p) => p.pose))];
      let updated = 0;
      for (const pose of poses) {
        if (pose === runtime.copiedLayerOrder.sourcePose) continue;
        if (applyLayerOrderToPose(pose) > 0) updated++;
      }
      refreshAllUI();
      scheduleSaveDraft();
      showToast(`วางลำดับ Layer Order ลงอีก ${updated} ท่าเรียบร้อย!`);
    });

    el.btnModeSlice.addEventListener("click", () => setMode("slice"));
    el.btnModeRig.addEventListener("click", () => setMode("rig"));
    el.btnPrevItem.addEventListener("click", () => focusOnAdjacentItem(-1));
    el.btnNextItem.addEventListener("click", () => focusOnAdjacentItem(1));

    el.btnQuickSelectAll.addEventListener("click", () => {
      if (state.mode !== "slice") setMode("slice");
      state.selectedCropIds = state.cropBoxes.map((b) => b.id);
      state.selectedCropId = state.cropBoxes[0]?.id || null;
      updateInspectorUI();
      showToast(`รวบเลือกทั้งหมด ${state.selectedCropIds.length} ช่องแล้ว`);
    });

    el.btnQuickFlipX.addEventListener("click", () => {
      const cfg = state.directions[state.activeDirection];
      cfg.flipX = !cfg.flipX;
      updateDirectionInspector();
      scheduleSaveDraft();
      showToast(`Flip X (${state.activeDirection}): ${cfg.flipX ? "ON" : "OFF"}`);
    });

    el.btnQuickFlipY.addEventListener("click", () => {
      const cfg = state.directions[state.activeDirection];
      cfg.flipY = !cfg.flipY;
      updateDirectionInspector();
      scheduleSaveDraft();
      showToast(`Flip Y (${state.activeDirection}): ${cfg.flipY ? "ON" : "OFF"}`);
    });

    el.btnQuickDetectIslands.addEventListener("click", detectPixelIslands);
    el.btnQuickAutoSlice.addEventListener("click", extractAllPartsFromCropBoxes);

    el.btnToggleInspector.addEventListener("click", () => {
      const willShow = el.inspectorCard.hidden;
      el.inspectorCard.hidden = !willShow;
      el.btnToggleInspector.classList.toggle("active", willShow);
      resizeCanvas();
    });

    el.btnToggleDirection.addEventListener("click", () => {
      const willShow = el.directionBar.hidden;
      el.directionBar.hidden = !willShow;
      el.directionCard.hidden = !willShow;
      el.btnToggleDirection.classList.toggle("active", willShow);
      resizeCanvas();
    });

    document.querySelectorAll("[data-tool]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.tool = btn.dataset.tool;
        document.querySelectorAll("[data-tool]").forEach((b) => b.classList.toggle("active", b === btn));
      });
    });

    el.chkShowBones.addEventListener("change", () => (state.view.showBones = el.chkShowBones.checked));
    el.chkShowPivots.addEventListener("change", () => (state.view.showPivots = el.chkShowPivots.checked));
    el.chkShowSockets.addEventListener("change", () => (state.view.showSockets = el.chkShowSockets.checked));
    el.chkShowGrid.addEventListener("change", () => (state.view.showGrid = el.chkShowGrid.checked));
    el.chkShowCropCenter.addEventListener("change", () => (state.view.showCropCenter = el.chkShowCropCenter.checked));
    el.chkSnapPixels.addEventListener("change", () => (state.view.snapToPixels = el.chkSnapPixels.checked));
    el.chkShowRigGuides.addEventListener("change", () => (state.view.showRigGuides = el.chkShowRigGuides.checked));

    el.btnZoomIn.addEventListener("click", () => {
      state.view.zoom = Math.min(8, state.view.zoom * 1.2);
      el.zoomLabel.textContent = `${Math.round(state.view.zoom * 100)}%`;
    });
    el.btnZoomOut.addEventListener("click", () => {
      state.view.zoom = Math.max(0.15, state.view.zoom * 0.82);
      el.zoomLabel.textContent = `${Math.round(state.view.zoom * 100)}%`;
    });
    el.btnZoomReset.addEventListener("click", fitCanvasToContent);

    // Dropzone & Upload
    el.dropZone.addEventListener("click", () => el.sheetFileInput.click());
    el.sheetFileInput.addEventListener("change", (e) => handleSheetFile(e.target.files[0]));
    el.dropZone.addEventListener("dragover", (e) => {
      e.preventDefault();
      el.dropZone.classList.add("drag-over");
    });
    el.dropZone.addEventListener("dragleave", () => el.dropZone.classList.remove("drag-over"));
    el.dropZone.addEventListener("drop", (e) => {
      e.preventDefault();
      el.dropZone.classList.remove("drag-over");
      handleSheetFile(e.dataTransfer.files[0]);
    });

    el.btnLoadSample.addEventListener("click", async () => {
      await loadSpriteSheetFromDataUrl(generateSampleSpriteSheet());
      showToast("โหลดภาพตัวอย่าง (5 Poses × 7 Parts) สำเร็จ!");
    });

    // Slicer Buttons
    el.btnCreateStandStarter.addEventListener("click", createStandStarterBoxes);
    el.btnGenerateGrid.addEventListener("click", () => {
      generateGridCropBoxes();
      renderCropGallery();
      renderPoseSetsUI();
    });
    el.btnAutoDetect.addEventListener("click", () => {
      autoFitCropBoxesToPixels();
      renderCropGallery();
    });
    el.btnDetectIslands.addEventListener("click", () => {
      detectPixelIslands();
      renderCropGallery();
    });
    el.btnAddCropBox.addEventListener("click", () => {
      const box = {
        id: uid("crop"),
        pose: state.activePose || "STAND",
        partName: `PART_${state.cropBoxes.length + 1}`,
        x: 20,
        y: 20,
        w: 64,
        h: 64,
      };
      state.cropBoxes.push(box);
      state.selectedCropId = box.id;
      updateInspectorUI();
      renderCropGallery();
      scheduleSaveDraft();
    });
    el.btnDeleteCropBox.addEventListener("click", () => {
      if (!state.selectedCropId) return;
      state.cropBoxes = state.cropBoxes.filter((b) => b.id !== state.selectedCropId);
      state.selectedCropId = state.cropBoxes[0]?.id || null;
      updateInspectorUI();
      renderCropGallery();
      scheduleSaveDraft();
    });
    el.btnSelectAllCrops.addEventListener("click", () => {
      state.selectedCropIds = state.cropBoxes.map((b) => b.id);
      state.selectedCropId = state.cropBoxes[0]?.id || null;
      updateInspectorUI();
      showToast(`เลือกทั้งหมด ${state.selectedCropIds.length} ช่องแล้ว`);
    });
    el.btnSnapSelectedBox.addEventListener("click", () => {
      const targets =
        state.selectedCropIds.length > 0
          ? state.cropBoxes.filter((b) => state.selectedCropIds.includes(b.id))
          : state.cropBoxes.filter((b) => b.id === state.selectedCropId);
      if (targets.length === 0) {
        showToast("กรุณาเลือกกรอบตัดก่อน");
        return;
      }
      let snappedCount = 0;
      for (const box of targets) {
        if (snapSingleCropBoxToPixels(box)) snappedCount++;
      }
      if (snappedCount > 0) {
        updateInspectorUI();
        renderCropGallery();
        scheduleSaveDraft();
        showToast(`Snap ${snappedCount} กรอบให้พอดีกับพิกเซลแล้ว`);
      } else {
        showToast("ไม่พบพิกเซลภายในกรอบที่เลือก");
      }
    });
    el.btnAutoCenterBoxes.addEventListener("click", () => {
      const targets =
        state.selectedCropIds.length > 0
          ? state.cropBoxes.filter((b) => state.selectedCropIds.includes(b.id))
          : state.cropBoxes.length > 0
            ? state.cropBoxes
            : [];
      if (targets.length === 0) {
        showToast("ยังไม่มีกรอบตัด");
        return;
      }
      let centered = 0;
      for (const box of targets) {
        if (centerCropBoxOnPixels(box)) centered++;
      }
      updateInspectorUI();
      renderCropGallery();
      scheduleSaveDraft();
      showToast(`จัดจุดกึ่งกลาง + ตรงกลางภาพอัตโนมัติ ${centered} กรอบ (ขนาดกรอบคงเดิม)`);
    });
    if (el.btnToggleAllInAnim) {
      el.btnToggleAllInAnim.addEventListener("click", () => {
        if (state.cropBoxes.length === 0) return;
        pushUndoSnapshot();
        const allChecked = state.cropBoxes.every((b) => b.inAnim !== false);
        for (const b of state.cropBoxes) b.inAnim = !allChecked;
        renderCropGallery();
        scheduleSaveDraft();
        showToast(!allChecked ? "ติ๊กเลือกกรอบทั้งหมดแล้ว" : "ยกเลิกติ๊กกรอบทั้งหมดแล้ว");
      });
    }

    if (el.btnSyncCheckedToRig) {
      el.btnSyncCheckedToRig.addEventListener("click", async () => {
        const checkedBoxes = state.cropBoxes.filter((b) => b.inAnim !== false);
        if (checkedBoxes.length === 0) {
          showToast("กรุณาติ๊กเลือกอย่างน้อย 1 กรอบในรายการก่อน");
          return;
        }
        pushUndoSnapshot();
        state.parts = [];
        for (const b of checkedBoxes) {
          await extractSingleCropBoxToRig(b);
        }
        state.activePose = "__MIXED__";
        // Auto-rig the mixed parts with BODY as root
        const poseParts = getActivePoseParts();
        const body =
          poseParts.find((p) => p.name.toUpperCase().includes("BODY")) ||
          poseParts.find((p) => p.name.toUpperCase().includes("TORSO")) ||
          poseParts[0];
        if (body) {
          body.parentId = null;
          for (const p of poseParts) {
            if (p.id !== body.id && !p.parentId) p.parentId = body.id;
          }
        }
        setMode("rig");
        switchLeftTab("rig");
        refreshAllUI();
        fitCanvasToContent();
        renderAll();
        showToast(`ส่ง ${checkedBoxes.length} ชิ้นที่ติ๊กเข้าสู่โหมด MIXED Animation แล้ว!`);
      });
    }

    el.btnAutoSliceExtract.addEventListener("click", extractAllPartsFromCropBoxes);

    // Rig Buttons
    el.btnAutoRig.addEventListener("click", () => {
      autoRigByTorso();
      showToast("เชื่อมโครงสร้างกระดูก (Body Root) อัตโนมัติแล้ว");
    });
    el.btnAutoPivots.addEventListener("click", () => {
      autoGuessPivots();
      showToast("กำหนดจุดหมุนข้อต่อ (Joint Pivots) อัตโนมัติแล้ว");
    });
    el.btnAutoCenterPivots.addEventListener("click", () => {
      for (const p of state.parts) {
        p.pivotX = Math.round(p.width / 2);
        p.pivotY = Math.round(p.height / 2);
      }
      updateInspectorUI();
      renderAll();
      scheduleSaveDraft();
      showToast("จัด Pivot ไว้กึ่งกลางชิ้นส่วนทั้งหมดอัตโนมัติแล้ว");
    });
    el.btnSymmetrizeLimbs.addEventListener("click", () => {
      const poseParts = getActivePoseParts();
      if (poseParts.length === 0) return;
      pushUndoSnapshot();
      const lArm = poseParts.find((p) => /L\.?\s*ARM|LEFT\s*ARM/i.test(p.name));
      const rArm = poseParts.find((p) => /R\.?\s*ARM|RIGHT\s*ARM/i.test(p.name));
      const lLeg = poseParts.find((p) => /L\.?\s*LEG|LEFT\s*LEG/i.test(p.name));
      const rLeg = poseParts.find((p) => /R\.?\s*LEG|RIGHT\s*LEG/i.test(p.name));
      const alignPair = (a, b) => {
        if (!a || !b) return;
        const avgY = Math.round((a.posY + b.posY) / 2);
        const avgDistX = Math.round((Math.abs(a.posX) + Math.abs(b.posX)) / 2);
        a.posY = avgY;
        b.posY = avgY;
        a.posX = -avgDistX;
        b.posX = avgDistX;
      };
      alignPair(lArm, rArm);
      alignPair(lLeg, rLeg);
      updateInspectorUI();
      renderAll();
      scheduleSaveDraft();
      showToast("จัดตำแหน่งแขน-ขาซ้ายขวาให้เท่ากันแล้ว!");
    });
    if (el.btnSmartAutoDesign) el.btnSmartAutoDesign.addEventListener("click", smartAutoDesignRig);
    if (el.geminiApiKeyInput) {
      el.geminiApiKeyInput.value = localStorage.getItem(GEMINI_KEY_STORAGE) || "";
      el.geminiApiKeyInput.addEventListener("change", () => {
        localStorage.setItem(GEMINI_KEY_STORAGE, el.geminiApiKeyInput.value.trim());
      });
    }
    if (el.btnGeminiAutoDesign) el.btnGeminiAutoDesign.addEventListener("click", geminiAutoDesignRig);

    el.activePoseSelect.addEventListener("change", () => {
      state.activePose = el.activePoseSelect.value;
      const poseParts = getActivePoseParts();
      state.selectedPartId = poseParts[0]?.id || null;
      refreshAllUI();
      scheduleSaveDraft();
    });

    const applyCopiedPoseRigTo = (targetPose) => {
      const copied = runtime.copiedPoseRig;
      if (!copied) return 0;
      const targetParts = state.parts.filter((p) => p.pose === targetPose);
      let applied = 0;

      for (const p of targetParts) {
        const tmpl = copied.parts.find(
          (item) => item.name.toUpperCase() === p.name.toUpperCase()
        );
        if (!tmpl) continue;
        p.pivotX = tmpl.pivotX;
        p.pivotY = tmpl.pivotY;
        p.posX = tmpl.posX;
        p.posY = tmpl.posY;
        p.rotation = tmpl.rotation;
        p.zIndex = tmpl.zIndex;
        p.flipX = tmpl.flipX;
        p.flipY = tmpl.flipY;
        applied++;
      }

      // Resolve parentId by parentName within targetPose
      for (const p of targetParts) {
        const tmpl = copied.parts.find(
          (item) => item.name.toUpperCase() === p.name.toUpperCase()
        );
        if (!tmpl) continue;
        if (!tmpl.parentName) {
          p.parentId = null;
        } else {
          const parentPart = targetParts.find(
            (cand) => cand.name.toUpperCase() === tmpl.parentName.toUpperCase()
          );
          p.parentId = parentPart ? parentPart.id : null;
        }
      }
      return applied;
    };

    el.btnCopyPoseRig.addEventListener("click", () => {
      const poseParts = getActivePoseParts();
      if (poseParts.length === 0) {
        showToast("ไม่มีชิ้นส่วนในท่านี้ให้คัดลอก");
        return;
      }
      runtime.copiedPoseRig = {
        sourcePose: state.activePose,
        parts: poseParts.map((p) => {
          const parent = poseParts.find((cand) => cand.id === p.parentId);
          return {
            name: p.name,
            parentName: parent ? parent.name : null,
            pivotX: p.pivotX,
            pivotY: p.pivotY,
            posX: p.posX,
            posY: p.posY,
            rotation: p.rotation,
            zIndex: p.zIndex,
            flipX: p.flipX,
            flipY: p.flipY,
          };
        }),
      };
      showToast(`คัดลอกโครง Rig ของท่า "${state.activePose}" (${poseParts.length} ชิ้น) แล้ว!`);
    });

    el.btnPastePoseRig.addEventListener("click", () => {
      if (!runtime.copiedPoseRig) {
        showToast("กรุณากด Copy Pose Rig ของท่าต้นแบบก่อน");
        return;
      }
      pushUndoSnapshot();
      const count = applyCopiedPoseRigTo(state.activePose);
      refreshAllUI();
      scheduleSaveDraft();
      showToast(`วางโครง Rig จาก "${runtime.copiedPoseRig.sourcePose}" ลง "${state.activePose}" (${count} ชิ้น) แล้ว!`);
    });

    el.btnPastePoseRigAll.addEventListener("click", () => {
      if (!runtime.copiedPoseRig) {
        showToast("กรุณากด Copy Pose Rig ของท่าต้นแบบก่อน");
        return;
      }
      pushUndoSnapshot();
      const poses = [...new Set(state.parts.map((p) => p.pose))];
      let updatedPoses = 0;
      for (const pose of poses) {
        if (pose === runtime.copiedPoseRig.sourcePose) continue;
        if (applyCopiedPoseRigTo(pose) > 0) updatedPoses++;
      }
      refreshAllUI();
      scheduleSaveDraft();
      showToast(`วางโครง Rig จาก "${runtime.copiedPoseRig.sourcePose}" ลงอีก ${updatedPoses} ท่าสำเร็จ!`);
    });

    // Direction Controls
    el.btnDir4.addEventListener("click", () => {
      state.directionMode = 4;
      renderDirectionButtons();
      scheduleSaveDraft();
    });
    el.btnDir8.addEventListener("click", () => {
      state.directionMode = 8;
      renderDirectionButtons();
      scheduleSaveDraft();
    });

    const syncDirFromUI = () => {
      const cfg = state.directions[state.activeDirection];
      cfg.flipX = el.dirFlipX.checked;
      cfg.flipY = el.dirFlipY.checked;
      cfg.offsetX = Number(el.dirOffsetX.value) || 0;
      cfg.offsetY = Number(el.dirOffsetY.value) || 0;
      cfg.rotation = Number(el.dirRotation.value) || 0;
      scheduleSaveDraft();
    };
    [el.dirFlipX, el.dirFlipY, el.dirOffsetX, el.dirOffsetY, el.dirRotation].forEach((inp) => {
      inp.addEventListener("input", syncDirFromUI);
      inp.addEventListener("change", syncDirFromUI);
    });
    el.btnCopyDirToAll.addEventListener("click", () => {
      state.directions[state.activeDirection] = { flipX: false, flipY: false, offsetX: 0, offsetY: 0, rotation: 0 };
      updateDirectionInspector();
      scheduleSaveDraft();
    });

    // Crop Inspector Inputs
    const syncCropFromUI = () => {
      const box = state.cropBoxes.find((b) => b.id === state.selectedCropId);
      if (!box) return;
      box.pose = el.cropPoseInput.value;
      box.partName = el.cropPartInput.value;
      box.x = Number(el.cropX.value) || 0;
      box.y = Number(el.cropY.value) || 0;
      box.w = Math.max(4, Number(el.cropW.value) || 4);
      box.h = Math.max(4, Number(el.cropH.value) || 4);
      scheduleSaveDraft();
    };
    [el.cropPoseInput, el.cropPartInput, el.cropX, el.cropY, el.cropW, el.cropH].forEach((inp) => {
      inp.addEventListener("input", syncCropFromUI);
    });

    // Part Inspector Inputs
    const syncPartFromUI = () => {
      const part = state.parts.find((p) => p.id === state.selectedPartId);
      if (!part) return;
      part.name = el.partNameInput.value;
      part.parentId = el.partParentSelect.value || null;
      part.pivotX = Number(el.partPivotX.value) || 0;
      part.pivotY = Number(el.partPivotY.value) || 0;
      part.posX = Number(el.partPosX.value) || 0;
      part.posY = Number(el.partPosY.value) || 0;
      part.rotation = Number(el.partRot.value) || 0;
      part.zIndex = Number(el.partZIndex.value) || 0;
      part.flipX = el.partFlipX.checked;
      part.flipY = el.partFlipY.checked;
      if (el.partLocked) part.locked = el.partLocked.checked;
      renderBoneTreeAndLayers();
      scheduleSaveDraft();
    };
    [
      el.partNameInput,
      el.partParentSelect,
      el.partPivotX,
      el.partPivotY,
      el.partPosX,
      el.partPosY,
      el.partRot,
      el.partZIndex,
      el.partFlipX,
      el.partFlipY,
      el.partLocked,
    ].forEach((inp) => {
      if (!inp) return;
      inp.addEventListener("input", syncPartFromUI);
      inp.addEventListener("change", syncPartFromUI);
    });

    const matchPartIdForSocketName = (sockName) => {
      const poseParts = getActivePoseParts();
      if (poseParts.length === 0) return null;
      const u = sockName.toUpperCase();
      if (u === "HEAD") return poseParts.find((p) => p.name.toUpperCase().includes("HEAD"))?.id;
      if (u === "BODY") return poseParts.find((p) => p.name.toUpperCase().includes("BODY") || p.name.toUpperCase().includes("TORSO"))?.id;
      if (u === "L ARM") return poseParts.find((p) => /L\.?\s*ARM|LEFT\s*ARM/i.test(p.name))?.id;
      if (u === "R ARM") return poseParts.find((p) => /R\.?\s*ARM|RIGHT\s*ARM/i.test(p.name))?.id;
      if (u === "L LEG") return poseParts.find((p) => /L\.?\s*LEG|LEFT\s*LEG/i.test(p.name))?.id;
      if (u === "R LEG") return poseParts.find((p) => /R\.?\s*LEG|RIGHT\s*LEG/i.test(p.name))?.id;
      if (u === "TAIL") return poseParts.find((p) => p.name.toUpperCase().includes("TAIL"))?.id;
      if (u === "L WING") return poseParts.find((p) => /L\.?\s*WING|LEFT\s*WING/i.test(p.name))?.id || poseParts.find((p) => p.name.toUpperCase().includes("WING"))?.id;
      if (u === "R WING" || u === "WING") return poseParts.find((p) => /R\.?\s*WING|RIGHT\s*WING/i.test(p.name))?.id || poseParts.find((p) => p.name.toUpperCase().includes("WING"))?.id;
      return null;
    };

    if (el.newSocketNameSelect) {
      el.newSocketNameSelect.addEventListener("change", () => {
        const val = el.newSocketNameSelect.value;
        if (val === "__custom__") {
          el.newSocketName.value = "";
          el.newSocketName.focus();
        } else {
          el.newSocketName.value = val;
          const matchedParent = matchPartIdForSocketName(val);
          if (matchedParent) el.newSocketParent.value = matchedParent;
        }
      });
    }
    if (el.newSocketName) {
      el.newSocketName.addEventListener("input", () => {
        const presets = ["Head", "Body", "L Arm", "R Arm", "L Leg", "R Leg", "Tails/Wings"];
        if (el.newSocketNameSelect) {
          el.newSocketNameSelect.value = presets.includes(el.newSocketName.value) ? el.newSocketName.value : "__custom__";
        }
      });
    }

    // Equipment & Sockets
    el.btnAddSocket.addEventListener("click", () => {
      const parentId = el.newSocketParent.value;
      if (!parentId) {
        showToast("กรุณา Slice ชิ้นส่วนก่อนสร้าง Socket");
        return;
      }
      const sock = {
        id: uid("sock"),
        name: el.newSocketName.value.trim() || "Socket",
        category: el.newSocketCategory ? el.newSocketCategory.value : "Weapon",
        parentId,
        offsetX: 0,
        offsetY: 0,
        rotation: 0,
        scale: 1,
        zOffset: 0.5,
        flipX: false,
        dataUrl: null,
        img: null,
      };
      state.sockets.push(sock);
      state.selectedSocketId = sock.id;
      renderSocketsUI();
      scheduleSaveDraft();
    });

    el.btnPresetSockets.addEventListener("click", () => {
      const poseParts = getActivePoseParts();
      if (poseParts.length === 0) {
        showToast("กรุณา Slice ชิ้นส่วนก่อน");
        return;
      }
      const findPart = (kw) => poseParts.find((p) => p.name.toUpperCase().includes(kw))?.id || poseParts[0].id;
      const bodyId = poseParts.find((p) => p.name.toUpperCase().includes("BODY") || p.name.toUpperCase().includes("TORSO"))?.id || poseParts[0].id;
      const presets = [
        { name: "Head", category: "Hat", parentId: findPart("HEAD"), offsetX: 0, offsetY: -20, zOffset: 0.5 },
        { name: "Body", category: "Shirt", parentId: bodyId, offsetX: 0, offsetY: 0, zOffset: 0.5 },
        { name: "L Arm", category: "Glove", parentId: findPart("L. ARM"), offsetX: 0, offsetY: 16, zOffset: 0.4 },
        { name: "R Arm", category: "Weapon", parentId: findPart("RIGHT ARM"), offsetX: 4, offsetY: 18, zOffset: 0.6 },
        { name: "L Leg", category: "Sock", parentId: findPart("LEFT LEG"), offsetX: 0, offsetY: 16, zOffset: 0.4 },
        { name: "R Leg", category: "Sock", parentId: findPart("RIGHT LEG"), offsetX: 0, offsetY: 16, zOffset: 0.4 },
        { name: "Tails/Wings", category: "Tail", parentId: findPart("TAIL"), offsetX: 0, offsetY: 0, zOffset: 0.4 },
      ];
      for (const pr of presets) {
        state.sockets.push({
          id: uid("sock"),
          rotation: 0,
          scale: 1,
          flipX: false,
          dataUrl: null,
          img: null,
          ...pr,
        });
      }
      state.selectedSocketId = state.sockets[state.sockets.length - 1].id;
      renderSocketsUI();
      scheduleSaveDraft();
      showToast("สร้าง Socket ครบเซ็ต (หมวก/เสื้อ/กระเป๋า/ถุงมือ/ถุงเท้า/หาง/อาวุธ) แล้ว! ลากจุดสีเขียวบน Canvas ได้เลย");
    });

    el.equipFileInput.addEventListener("change", (e) => {
      const file = e.target.files[0];
      const sock = state.sockets.find((s) => s.id === state.selectedSocketId);
      if (!file || !sock) return;
      const reader = new FileReader();
      reader.onload = async (ev) => {
        sock.dataUrl = ev.target.result;
        sock.img = await loadImageFromUrl(sock.dataUrl);
        renderSocketsUI();
        scheduleSaveDraft();
        showToast(`สวมใส่อุปกรณ์บน ${sock.name} สำเร็จ!`);
      };
      reader.readAsDataURL(file);
    });

    el.btnDemoWeapon.addEventListener("click", async () => {
      const sock = state.sockets.find((s) => s.id === state.selectedSocketId);
      if (!sock) return;
      sock.dataUrl = generateDemoSword();
      sock.img = await loadImageFromUrl(sock.dataUrl);
      renderSocketsUI();
      scheduleSaveDraft();
    });

    el.btnDemoHat.addEventListener("click", async () => {
      const sock = state.sockets.find((s) => s.id === state.selectedSocketId);
      if (!sock) return;
      sock.dataUrl = generateDemoHat();
      sock.img = await loadImageFromUrl(sock.dataUrl);
      renderSocketsUI();
      scheduleSaveDraft();
    });

    el.btnClearEquipImg.addEventListener("click", () => {
      const sock = state.sockets.find((s) => s.id === state.selectedSocketId);
      if (!sock) return;
      sock.dataUrl = null;
      sock.img = null;
      renderSocketsUI();
      scheduleSaveDraft();
    });

    if (el.sockNameSelect) {
      el.sockNameSelect.addEventListener("change", () => {
        const sock = state.sockets.find((s) => s.id === state.selectedSocketId);
        if (!sock) return;
        const val = el.sockNameSelect.value;
        if (val === "__custom__") {
          el.sockNameInput.focus();
        } else {
          sock.name = val;
          el.sockNameInput.value = val;
          const matchedParent = matchPartIdForSocketName(val);
          if (matchedParent) sock.parentId = matchedParent;
          renderSocketsUI();
          scheduleSaveDraft();
        }
      });
    }
    if (el.sockNameInput) {
      el.sockNameInput.addEventListener("input", () => {
        const sock = state.sockets.find((s) => s.id === state.selectedSocketId);
        if (!sock) return;
        sock.name = el.sockNameInput.value;
        el.selectedSocketLabel.textContent = sock.name;
        const presets = ["Head", "Body", "L Arm", "R Arm", "L Leg", "R Leg", "Tails/Wings"];
        if (el.sockNameSelect) {
          el.sockNameSelect.value = presets.includes(sock.name) ? sock.name : "__custom__";
        }
        renderSocketsUI();
        scheduleSaveDraft();
      });
    }

    const syncSockFromUI = () => {
      const sock = state.sockets.find((s) => s.id === state.selectedSocketId);
      if (!sock) return;
      if (el.sockCategory) sock.category = el.sockCategory.value;
      if (el.sockParentSelect && el.sockParentSelect.value) sock.parentId = el.sockParentSelect.value;
      sock.offsetX = Number(el.sockOffX.value) || 0;
      sock.offsetY = Number(el.sockOffY.value) || 0;
      sock.rotation = Number(el.sockRot.value) || 0;
      sock.scale = Math.max(0.1, Number(el.sockScale.value) || 1);
      sock.zOffset = Number(el.sockZ.value) || 0;
      sock.flipX = el.sockFlipX.checked;
      renderSocketsUI();
      scheduleSaveDraft();
    };
    [el.sockCategory, el.sockParentSelect, el.sockOffX, el.sockOffY, el.sockRot, el.sockScale, el.sockZ, el.sockFlipX].forEach((inp) => {
      if (!inp) return;
      inp.addEventListener("input", syncSockFromUI);
      inp.addEventListener("change", syncSockFromUI);
    });

    el.btnCopySocketStyle.addEventListener("click", () => {
      const sock = state.sockets.find((s) => s.id === state.selectedSocketId);
      if (!sock) return;
      runtime.copiedSocketStyle = {
        category: sock.category || "Weapon",
        offsetX: sock.offsetX,
        offsetY: sock.offsetY,
        rotation: sock.rotation,
        scale: sock.scale,
        zOffset: sock.zOffset,
        flipX: sock.flipX,
      };
      showToast(`Copy Style ของ Socket "${sock.name}" แล้ว!`);
    });

    el.btnPasteSocketStyle.addEventListener("click", () => {
      const sock = state.sockets.find((s) => s.id === state.selectedSocketId);
      if (!sock || !runtime.copiedSocketStyle) {
        showToast("กรุณากด Copy Style ของ Socket ต้นแบบก่อน");
        return;
      }
      pushUndoSnapshot();
      const st = runtime.copiedSocketStyle;
      sock.category = st.category;
      sock.offsetX = st.offsetX;
      sock.offsetY = st.offsetY;
      sock.rotation = st.rotation;
      sock.scale = st.scale;
      sock.zOffset = st.zOffset;
      sock.flipX = st.flipX;
      renderSocketsUI();
      scheduleSaveDraft();
      showToast(`วาง Style ลงบน Socket "${sock.name}" สำเร็จ!`);
    });

    el.btnDeleteSocket.addEventListener("click", () => {
      state.sockets = state.sockets.filter((s) => s.id !== state.selectedSocketId);
      state.selectedSocketId = state.sockets[0]?.id || null;
      renderSocketsUI();
      scheduleSaveDraft();
    });

    // Animation Controls
    el.btnPlayAnim.addEventListener("click", () => {
      state.anim.playing = !state.anim.playing;
      el.btnPlayAnim.textContent = state.anim.playing ? "⏸ Pause" : "▶ Play";
    });
    el.btnPlayAnim.textContent = state.anim.playing ? "⏸ Pause" : "▶ Play";

    const updateAnimZoom = (newZ, anchorX = null, anchorY = null) => {
      const oldZ = state.anim.zoom;
      const clamped = Math.min(4, Math.max(0.15, newZ));
      if (anchorX !== null && anchorY !== null) {
        const w = el.animPreviewCanvas.width;
        const h = el.animPreviewCanvas.height;
        const cx = w / 2 + state.anim.panX;
        const cy = h / 2 + 6 + state.anim.panY;
        const ratio = clamped / oldZ;
        state.anim.panX = anchorX - (anchorX - cx) * ratio - w / 2;
        state.anim.panY = anchorY - (anchorY - cy) * ratio - (h / 2 + 6);
      }
      state.anim.zoom = clamped;
      el.animZoomLabel.textContent = `${Math.round(state.anim.zoom * 100)}%`;
    };
    const fitAnimPreviewScale = () => {
      const poseParts = getActivePoseParts();
      if (poseParts.length === 0) return;
      state.anim.panX = 0;
      state.anim.panY = 0;
      const transforms = computeWorldTransforms(poseParts, false);
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const p of poseParts) {
        const tf = transforms.get(p.id);
        if (!tf) continue;
        minX = Math.min(minX, tf.x - p.pivotX);
        minY = Math.min(minY, tf.y - p.pivotY);
        maxX = Math.max(maxX, tf.x + (p.width - p.pivotX));
        maxY = Math.max(maxY, tf.y + (p.height - p.pivotY));
      }
      const rigW = Math.max(10, maxX - minX);
      const rigH = Math.max(10, maxY - minY);
      const pw = el.animPreviewCanvas.width - 36;
      const ph = el.animPreviewCanvas.height - 36;
      updateAnimZoom(Math.min(pw / rigW, ph / rigH));
      showToast(`Fit Scale: ${Math.round(state.anim.zoom * 100)}%`);
    };
    el.btnAnimZoomIn.addEventListener("click", () => updateAnimZoom(state.anim.zoom * 1.18));
    el.btnAnimZoomOut.addEventListener("click", () => updateAnimZoom(state.anim.zoom * 0.85));
    el.btnAnimZoomFit.addEventListener("click", fitAnimPreviewScale);
    if (el.chkAnimSnapGround) {
      el.chkAnimSnapGround.addEventListener("change", () => {
        state.anim.snapToGround = el.chkAnimSnapGround.checked;
      });
    }
    if (el.chkAnimAutoBalance) {
      el.chkAnimAutoBalance.addEventListener("change", () => {
        state.anim.autoBalance = el.chkAnimAutoBalance.checked;
        showToast(state.anim.autoBalance ? "⚖️ เปิด Auto-Balance แล้ว" : "ปิด Auto-Balance (ใช้ค่า Manual)");
      });
    }
    el.animPreviewCanvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const rect = el.animPreviewCanvas.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        updateAnimZoom(state.anim.zoom * (e.deltaY < 0 ? 1.15 : 0.87), mx, my);
      },
      { passive: false }
    );

    let animPanning = false;
    let animPanStart = { x: 0, y: 0, px: 0, py: 0 };
    el.animPreviewCanvas.addEventListener("mousedown", (e) => {
      animPanning = true;
      animPanStart = { x: e.clientX, y: e.clientY, px: state.anim.panX, py: state.anim.panY };
    });
    window.addEventListener("mousemove", (e) => {
      if (!animPanning) return;
      state.anim.panX = animPanStart.px + (e.clientX - animPanStart.x);
      state.anim.panY = animPanStart.py + (e.clientY - animPanStart.y);
    });
    window.addEventListener("mouseup", () => {
      animPanning = false;
    });

    document.querySelectorAll(".anim-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.anim.preset = btn.dataset.anim;
        document.querySelectorAll(".anim-btn").forEach((b) => b.classList.toggle("active", b === btn));
      });
    });

    el.animSpeed.addEventListener("input", () => {
      state.anim.speed = Number(el.animSpeed.value) || 1;
      el.animSpeedVal.textContent = `${state.anim.speed.toFixed(1)}x`;
    });

    // Face Animation Controls (Eye Blink & Mouth)
    const bindFaceImageUpload = (inputEl, urlKey, imgKey, label) => {
      if (!inputEl) return;
      inputEl.addEventListener("change", (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = async (ev) => {
          state.face[urlKey] = ev.target.result;
          state.face[imgKey] = await loadImageFromUrl(ev.target.result);
          scheduleSaveDraft();
          showToast(`อัปโหลดภาพ ${label} สำเร็จ!`);
        };
        reader.readAsDataURL(file);
      });
    };

    bindFaceImageUpload(el.eyeOpenFile, "eyeOpenUrl", "eyeOpenImg", "ตาลืม");
    bindFaceImageUpload(el.eyeClosedFile, "eyeClosedUrl", "eyeClosedImg", "ตาหลับ");
    bindFaceImageUpload(el.mouthClosedFile, "mouthClosedUrl", "mouthClosedImg", "ปากปิด");
    bindFaceImageUpload(el.mouthHalfFile, "mouthHalfUrl", "mouthHalfImg", "ปากอ้ากลาง");
    bindFaceImageUpload(el.mouthOpenFile, "mouthOpenUrl", "mouthOpenImg", "ปากอ้ากว้าง");

    const applyDemoEyes = async (count) => {
      const demo = generateDemoEyes();
      state.face.eyeCount = count;
      if (el.eyeCountSelect) el.eyeCountSelect.value = String(count);
      state.face.eyeOpenUrl = demo.open;
      state.face.eyeClosedUrl = demo.closed;
      state.face.eyeOpenImg = await loadImageFromUrl(demo.open);
      state.face.eyeClosedImg = await loadImageFromUrl(demo.closed);
      renderAll();
      scheduleSaveDraft();
      showToast(`ใส่ตาตัวอย่าง (${count} ตา) แล้ว!`);
    };

    el.btnDemoEyes.addEventListener("click", () => applyDemoEyes(2));
    if (el.btnDemoEyes1) {
      el.btnDemoEyes1.addEventListener("click", () => applyDemoEyes(1));
    }
    el.btnClearEyes.addEventListener("click", () => {
      state.face.eyeOpenUrl = null;
      state.face.eyeClosedUrl = null;
      state.face.eyeOpenImg = null;
      state.face.eyeClosedImg = null;
      scheduleSaveDraft();
    });

    el.btnDemoMouth.addEventListener("click", async () => {
      const demo = generateDemoMouths();
      state.face.mouthClosedUrl = demo.closed;
      state.face.mouthHalfUrl = demo.half;
      state.face.mouthOpenUrl = demo.open;
      state.face.mouthClosedImg = await loadImageFromUrl(demo.closed);
      state.face.mouthHalfImg = await loadImageFromUrl(demo.half);
      state.face.mouthOpenImg = await loadImageFromUrl(demo.open);
      scheduleSaveDraft();
      showToast("ใส่ปากตัวอย่าง (ปิด/กลาง/กว้าง) แล้ว!");
    });
    el.btnClearMouth.addEventListener("click", () => {
      state.face.mouthClosedUrl = null;
      state.face.mouthHalfUrl = null;
      state.face.mouthOpenUrl = null;
      state.face.mouthClosedImg = null;
      state.face.mouthHalfImg = null;
      state.face.mouthOpenImg = null;
      scheduleSaveDraft();
    });

    const syncFaceFromUI = () => {
      state.face.blinkEnabled = el.chkBlinkEnabled.checked;
      if (el.eyeCountSelect) state.face.eyeCount = Number(el.eyeCountSelect.value) || 2;
      if (el.eyeSpacing) state.face.eyeSpacing = Math.max(0, Number(el.eyeSpacing.value) || 0);
      state.face.eyeOffsetX = Number(el.eyeOffX.value) || 0;
      state.face.eyeOffsetY = Number(el.eyeOffY.value) || 0;
      state.face.eyeScale = Math.max(0.1, Number(el.eyeScale.value) || 1);
      state.face.blinkInterval = Math.max(0.6, Number(el.eyeInterval.value) || 3.0);

      state.face.mouthMode = el.mouthModeSelect.value;
      state.face.mouthOffsetX = Number(el.mouthOffX.value) || 0;
      state.face.mouthOffsetY = Number(el.mouthOffY.value) || 0;
      if (el.eyeMouthGap) el.eyeMouthGap.value = state.face.mouthOffsetY - state.face.eyeOffsetY;
      if (el.eyeMouthGapVal) el.eyeMouthGapVal.textContent = String(state.face.mouthOffsetY - state.face.eyeOffsetY);
      state.face.mouthScale = Math.max(0.1, Number(el.mouthScale.value) || 1);
      state.face.mouthZ = Number(el.mouthZ.value) || 0.8;
      renderAll();
      scheduleSaveDraft();
    };
    if (el.eyeMouthGap) {
      const onGapChange = () => {
        const gap = Number(el.eyeMouthGap.value) || 0;
        if (el.eyeMouthGapVal) el.eyeMouthGapVal.textContent = String(gap);
        state.face.mouthOffsetY = state.face.eyeOffsetY + gap;
        if (el.mouthOffY) el.mouthOffY.value = state.face.mouthOffsetY;
        renderAll();
        scheduleSaveDraft();
      };
      el.eyeMouthGap.addEventListener("input", onGapChange);
      el.eyeMouthGap.addEventListener("change", onGapChange);
    }
    const setFacePresetPos = (xPos) => {
      state.face.eyeOffsetX = xPos;
      state.face.mouthOffsetX = xPos;
      if (el.eyeOffX) el.eyeOffX.value = xPos;
      if (el.mouthOffX) el.mouthOffX.value = xPos;
      scheduleSaveDraft();
    };
    if (el.btnFaceLeft) el.btnFaceLeft.addEventListener("click", () => setFacePresetPos(-8));
    if (el.btnFaceCenter) el.btnFaceCenter.addEventListener("click", () => setFacePresetPos(0));
    if (el.btnFaceRight) el.btnFaceRight.addEventListener("click", () => setFacePresetPos(8));

    [
      el.chkBlinkEnabled,
      el.eyeCountSelect,
      el.eyeSpacing,
      el.eyeOffX,
      el.eyeOffY,
      el.eyeScale,
      el.eyeInterval,
      el.mouthModeSelect,
      el.mouthOffX,
      el.mouthOffY,
      el.mouthScale,
      el.mouthZ,
    ].forEach((inp) => {
      if (!inp) return;
      inp.addEventListener("input", syncFaceFromUI);
      inp.addEventListener("change", syncFaceFromUI);
    });

    // Input Modal wiring
    const submitInputModal = () => {
      const val = el.inputModalField.value.trim();
      const cb = inputModalCallback;
      closeInputModal();
      if (val && cb) cb(val);
    };
    el.btnInputModalOk.addEventListener("click", submitInputModal);
    el.btnInputModalCancel.addEventListener("click", closeInputModal);
    el.btnCloseInputModal.addEventListener("click", closeInputModal);
    el.inputModalField.addEventListener("keydown", (e) => {
      if (e.key === "Enter") submitInputModal();
      if (e.key === "Escape") closeInputModal();
    });

    // GitHub Repo Save / Load
    try {
      const savedGh = JSON.parse(localStorage.getItem(GH_CONFIG_KEY) || "{}");
      if (savedGh.repo && el.ghRepoInput) el.ghRepoInput.value = savedGh.repo;
      if (savedGh.branch && el.ghBranchInput) el.ghBranchInput.value = savedGh.branch;
      if (savedGh.token && el.ghTokenInput) el.ghTokenInput.value = savedGh.token;
    } catch {
      // ignore
    }

    const openProjectsModal = () => {
      if (el.modalProjectNameInput) el.modalProjectNameInput.value = state.projectName || "HeroCharacter_01";
      el.githubModal.hidden = false;
      refreshGitHubProjectList();
    };

    el.btnSaveProject.addEventListener("click", openProjectsModal);
    el.btnLoadProject.addEventListener("click", openProjectsModal);
    el.btnCloseGithubModal.addEventListener("click", () => (el.githubModal.hidden = true));
    el.btnCloseGithubModal2.addEventListener("click", () => (el.githubModal.hidden = true));

    el.btnSaveProjectConfirm.addEventListener("click", async () => {
      const name = (el.modalProjectNameInput?.value || state.projectName || "HeroCharacter_01").trim();
      if (!name) {
        showToast("กรุณาตั้งชื่อโปรเจกต์ก่อนบันทึก");
        return;
      }
      state.projectName = name;
      el.projectNameInput.value = name;
      const status = el.modalProjectStatus?.value || "in_progress";
      const snap = buildFullProjectSnapshot();

      await idbSaveProject({
        id: `${status}_${name}`,
        name,
        status,
        savedAt: new Date().toISOString(),
        data: snap,
      });

      const { token } = getGhConfig();
      if (token) {
        try {
          const folder = status === "completed" ? "projects/completed" : "projects/in_progress";
          const suffix = status === "completed" ? "FINAL" : "WIP";
          await uploadBase64ToGitHub(
            `${folder}/${name}_${suffix}.json`,
            utf8ToBase64(JSON.stringify(snap, null, 2)),
            `Save project: ${name}`
          );
          if (state.sheetDataUrl) {
            await uploadBase64ToGitHub(
              `${folder}/${name}_sheet.png`,
              state.sheetDataUrl.split(",")[1],
              `Save sheet: ${name}`
            );
          }
          showToast(`💾 บันทึก "${name}" ลงเครื่องและ GitHub สำเร็จ!`);
        } catch (err) {
          showToast(`💾 บันทึก "${name}" ในเบราว์เซอร์แล้ว (GitHub: ${err.message})`);
        }
      } else {
        showToast(`💾 บันทึกโปรเจกต์ "${name}" สำเร็จ! (ไม่ต้องใช้ Token)`);
      }

      await refreshGitHubProjectList();
    });

    if (el.btnExportFullProject) {
      el.btnExportFullProject.addEventListener("click", () => {
        const name = (el.modalProjectNameInput?.value || state.projectName || "HeroCharacter_01").trim();
        state.projectName = name;
        el.projectNameInput.value = name;
        const snap = buildFullProjectSnapshot();
        const blob = new Blob([JSON.stringify(snap, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${name}_project.json`;
        a.click();
        URL.revokeObjectURL(url);
        showToast(`📦 ดาวน์โหลด "${name}_project.json" สำหรับนำไปเปิดในเบราว์เซอร์อื่นแล้ว!`);
      });
    }

    if (el.btnImportFullProject) {
      el.btnImportFullProject.addEventListener("click", () => {
        el.githubModal.hidden = true;
        el.importJsonInput.click();
      });
    }

    el.btnGhRefreshList.addEventListener("click", refreshGitHubProjectList);

    // Export / Import / Snippet / Reset
    el.btnExportJson.addEventListener("click", exportJsonFile);
    el.btnExportGif.addEventListener("click", exportAnimatedGif);
    el.btnImportJson.addEventListener("click", () => el.importJsonInput.click());
    el.importJsonInput.addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async (ev) => {
        try {
          const parsed = JSON.parse(ev.target.result);
          await applySerializedProject(parsed, true);
          scheduleSaveDraft();
        } catch (err) {
          showToast("ไฟล์ JSON ไม่ถูกต้อง");
        }
      };
      reader.readAsText(file);
      e.target.value = "";
    });

    el.btnCopySnippet.addEventListener("click", async () => {
      const code = generateGameLoaderSnippet();
      el.snippetCodeArea.value = code;
      el.snippetModal.hidden = false;
      try {
        await navigator.clipboard.writeText(code);
        showToast("คัดลอก Game Loader Snippet ลงคลิปบอร์ดแล้ว!");
      } catch {
        // Clipboard fallback handled in modal
      }
    });

    el.btnCopySnippetModal.addEventListener("click", async () => {
      await navigator.clipboard.writeText(el.snippetCodeArea.value);
      showToast("คัดลอกโค้ดสำเร็จ!");
    });
    el.btnCloseModal.addEventListener("click", () => (el.snippetModal.hidden = true));
    el.btnCloseModal2.addEventListener("click", () => (el.snippetModal.hidden = true));

    el.btnResetDraft.addEventListener("click", () => {
      if (!confirm("ต้องการล้างข้อมูล Draft ชั่วคราวทั้งหมดและเริ่มใหม่หรือไม่?")) return;
      sessionStorage.removeItem(SESSION_KEY);
      location.reload();
    });

    window.addEventListener("resize", resizeCanvas);

    // Context Menu Actions
    el.mainCanvas.addEventListener("contextmenu", (e) => {
      if (state.mode !== "slice") return;
      const rect = el.mainCanvas.getBoundingClientRect();
      const world = screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
      for (let i = state.cropBoxes.length - 1; i >= 0; i--) {
        const b = state.cropBoxes[i];
        if (world.x >= b.x && world.x <= b.x + b.w && world.y >= b.y && world.y <= b.y + b.h) {
          e.preventDefault();
          openCropContextMenu(b, e.clientX, e.clientY);
          return;
        }
      }
    });

    document.addEventListener("click", (e) => {
      if (el.cropContextMenu && !el.cropContextMenu.contains(e.target)) {
        hideCropContextMenu();
      }
    });

    el.ctxAddToRig.addEventListener("click", async () => {
      const box = state.cropBoxes.find((b) => b.id === runtime.contextTargetBoxId);
      hideCropContextMenu();
      if (!box) return;
      const targets =
        state.selectedCropIds.includes(box.id) && state.selectedCropIds.length > 1
          ? state.cropBoxes.filter((b) => state.selectedCropIds.includes(b.id))
          : [box];

      pushUndoSnapshot();
      for (const b of targets) {
        await extractSingleCropBoxToRig(b);
      }
      setMode("rig");
      switchLeftTab("rig");
      refreshAllUI();
      fitCanvasToContent();
      renderAll();
    });

    el.ctxToggleInAnim.addEventListener("click", async () => {
      const box = state.cropBoxes.find((b) => b.id === runtime.contextTargetBoxId);
      hideCropContextMenu();
      if (!box) return;
      pushUndoSnapshot();
      box.inAnim = box.inAnim === false;
      if (!box.inAnim) {
        state.parts = state.parts.filter((p) => !(p.pose === box.pose && p.name === box.partName));
        refreshAllUI();
        showToast(`เอา ${box.pose}:${box.partName} ออกจากแอนิเมชันแล้ว`);
      } else {
        await extractSingleCropBoxToRig(box);
      }
      renderCropGallery();
      scheduleSaveDraft();
    });

    el.ctxRenameBox.addEventListener("click", () => {
      const box = state.cropBoxes.find((b) => b.id === runtime.contextTargetBoxId);
      hideCropContextMenu();
      if (!box) return;
      openInputModal("✏️ Rename ชิ้นส่วน", "ตั้งชื่อชิ้นส่วนใหม่:", box.partName, (newName) => {
        pushUndoSnapshot();
        box.partName = newName;
        updateInspectorUI();
        renderCropGallery();
        scheduleSaveDraft();
        showToast(`เปลี่ยนชื่อเป็น "${box.partName}" แล้ว!`);
      });
    });

    el.ctxCopyBoxStyle.addEventListener("click", () => {
      const box = state.cropBoxes.find((b) => b.id === runtime.contextTargetBoxId);
      if (!box) return;
      runtime.copiedBoxStyle = { partName: box.partName, w: box.w, h: box.h };
      showToast(`คัดลอก Style "${box.partName}" (${box.w}×${box.h}) แล้ว!`);
      hideCropContextMenu();
    });

    el.ctxPasteBoxStyle.addEventListener("click", () => {
      const box = state.cropBoxes.find((b) => b.id === runtime.contextTargetBoxId);
      if (!box || !runtime.copiedBoxStyle) return;
      const cx = box.x + box.w / 2;
      const cy = box.y + box.h / 2;
      box.partName = runtime.copiedBoxStyle.partName;
      box.w = runtime.copiedBoxStyle.w;
      box.h = runtime.copiedBoxStyle.h;
      box.x = Math.round(cx - box.w / 2);
      box.y = Math.round(cy - box.h / 2);
      updateInspectorUI();
      renderCropGallery();
      scheduleSaveDraft();
      showToast(`วาง Style "${box.partName}" ลงกรอบแล้ว!`);
      hideCropContextMenu();
    });

    el.ctxCopyPoseRow.addEventListener("click", () => {
      const box = state.cropBoxes.find((b) => b.id === runtime.contextTargetBoxId);
      if (!box) return;
      copyPoseRowLayout(box.pose);
      hideCropContextMenu();
    });

    el.ctxPastePoseAll.addEventListener("click", () => {
      const layout = runtime.copiedPoseLayout;
      if (!layout) return;
      const rows = Math.max(1, parseInt(el.sliceRows.value, 10) || 1);
      const rowLabels = parseLabels(el.rowLabelsInput.value, rows, "POSE");
      const allPoses = [...new Set([...rowLabels, ...state.cropBoxes.map((b) => b.pose)])];
      let count = 0;
      for (const pose of allPoses) {
        if (pose === layout.sourcePose) continue;
        pastePoseRowLayoutTo(pose);
        count++;
      }
      showToast(`วางชุดกรอบจาก "${layout.sourcePose}" ลงทุกท่า (${count} ท่า) เรียบร้อย!`);
      hideCropContextMenu();
    });
  }

  // Initialize App
  async function init() {
    bindEvents();
    resizeCanvas();
    refreshAllUI();
    await loadDraft();
    fitCanvasToContent();
    requestAnimationFrame(animationLoop);
  }

  init();
})();
