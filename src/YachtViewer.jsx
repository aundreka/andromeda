import { memo, useEffect, useRef } from 'react'
import { mountYacht } from './yacht.js'

export default memo(function YachtViewer({ api, onEnter }) {
  const viewer = useRef(null)
  const enter = useRef(onEnter)
  useEffect(() => { enter.current = onEnter })
  useEffect(() => {
    const yacht = mountYacht(viewer.current, { onEnter: area => enter.current(area) })
    api.current = yacht
    return () => {
      api.current = null
      yacht.dispose()
    }
  }, [api])
  return (
    <div className="viewer yacht-viewer" id="viewer" ref={viewer}>
      <canvas id="yachtCanvas" tabIndex="0" role="img"
        aria-label="Interactive 3D model of the Andromeda yacht. Drag or use the arrow keys to rotate, scroll, pinch, or press plus and minus to zoom, and press 0 to reset. Use the area buttons below to step inside a room."></canvas>
      <div className="viewer-labels" id="viewerLabels" aria-hidden="true"></div>
      <div className="walk-fade" aria-hidden="true"></div>

      <div className="viewer-loading" id="viewerLoading" role="status">
        <div className="compass"><div className="ring"></div><div className="ring two"></div><div className="core"><svg className="icon" aria-hidden="true"><use href="#i-ship"/></svg></div></div>
        <p>Loading yacht…</p>
        <div className="loader-bar indeterminate"><span></span></div>
      </div>

      <div className="viewer-hint" id="viewerHint"><svg className="icon" aria-hidden="true"><use href="#i-move"/></svg> Drag to rotate · Tap a marker to step inside</div>

      <div className="viewer-controls" role="toolbar" aria-label="3D viewer controls">
        <button type="button" id="vZoomIn" aria-label="Zoom in" title="Zoom in"><svg className="icon" aria-hidden="true"><use href="#i-zoom-in"/></svg></button>
        <button type="button" id="vZoomOut" aria-label="Zoom out" title="Zoom out"><svg className="icon" aria-hidden="true"><use href="#i-zoom-out"/></svg></button>
        <span className="sep"></span>
        <button type="button" id="vAuto" aria-pressed="true" aria-label="Pause auto-rotate" title="Pause auto-rotate"><svg className="icon" aria-hidden="true"><use href="#i-pause"/></svg></button>
        <button type="button" id="vLabels" aria-pressed="true" aria-label="Show or hide labels" title="Show or hide labels"><svg className="icon" aria-hidden="true"><use href="#i-tag"/></svg></button>
        <button type="button" id="vReset" aria-label="Reset view" title="Reset view"><svg className="icon" aria-hidden="true"><use href="#i-rotate-ccw"/></svg></button>
        <button type="button" id="vFull" aria-label="Full screen" title="Full screen"><svg className="icon" aria-hidden="true"><use href="#i-maximize"/></svg></button>
      </div>

      <div className="viewer-fallback hidden" id="viewerFallback">
        <span className="empty-ic"><svg className="icon" aria-hidden="true"><use href="#i-alert-triangle"/></svg></span>
        <h4>The 3D tour couldn’t load</h4>
        <p>Check your connection and refresh in a WebGL-enabled browser.</p>
      </div>
    </div>
  )
})
