---
name: three-2d-motion
engine: three-2d
medium: 2d-vector
priority: 55
---
# Three.js 2D Motion Graphics

## 辨識特徵
- 畫面：高對比 2D 幾何圖層、漸層背景、粒子、圓角卡片與清晰大字標題（以 Three.js 正交攝影機渲染 2D 平面）
- 剪接：快節奏卡點切換，搭配平滑的推近、橫移或拉遠運鏡
- 聲音：節奏明確的電子／流行配樂或旁白
- 文字：大字標題與資訊卡片

## 製作預設
- 畫幅：1920×1080（或依參考片比例），24 fps
- 運鏡：直接透過 `Score.cam(shotId, t)` 控制 `T2D.applyCamera(cam)`
- 角色／圖形：全部保持純 2D 正交平面繪製，確保每格僅為時間 `t` 的純函數

## 已知的坑
- Headless Chrome 載入 Three.js ES module 需經由 `render.mjs` 內建的本機 HTTP 伺服器，勿直接用 `file://` 開啟。
