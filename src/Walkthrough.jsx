import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { CABINS, fmt } from './domain.js'
import { AREAS, getArea } from './tourAreas.js'
import { Icon } from './ui.jsx'
import { mountWalkthrough } from './walkthrough.js'
import YachtViewer from './YachtViewer.jsx'

const GROUPS = [...new Set(AREAS.map(area => area.group))]

function describe(area) {
  const cabin = CABINS.find(item => item.id === area.cabinId)
  return cabin ? `${cabin.desc} ${fmt(cabin.rate).replace('.00', '')} per guest, per night.` : area.blurb
}

// One frame, two scenes: the whole yacht, and the room a visitor steps into from it.
export default memo(function Tour() {
  const [areaId, setAreaId] = useState(null)
  const [viewId, setViewId] = useState(null)
  const viewer = useRef(null)
  const rooms = useRef(null)
  const yacht = useRef(null)
  const area = areaId && getArea(areaId)

  useEffect(() => {
    rooms.current = mountWalkthrough(viewer.current, { onView: setViewId })
    return () => rooms.current.dispose()
  }, [])

  const openRoom = useCallback(id => {
    rooms.current.setArea(id, true)
    setViewId(getArea(id).views[0].id)
    setAreaId(id)
  }, [])

  function chooseArea(id) {
    if (id === areaId) return
    if (!areaId) {
      // from the whole yacht: fly in first, or open directly if the model isn't ready
      if (!yacht.current?.enter(id)) openRoom(id)
      return
    }
    rooms.current.setArea(id)
    setViewId(getArea(id).views[0].id)
    setAreaId(id)
  }

  function backToYacht() {
    setAreaId(null)
    yacht.current?.surface()
  }

  return (
    <div className="tour" id="walkthrough">
      <div className="tour-stage reveal zoom" data-scene={area ? 'room' : 'yacht'}>
        <YachtViewer api={yacht} onEnter={openRoom} />
        <div className="viewer walk-viewer" ref={viewer}>
          <canvas data-walk="canvas" tabIndex="0" role="img"
            aria-label={area ? `3D walkthrough of the ${area.name}. Drag or use the arrow keys to look around. Press 1 to ${area.views.length} to walk to a spot, or 0 to return to the start.` : '3D room walkthrough'}></canvas>
          <div className="viewer-labels" data-walk="labels" aria-hidden="true"></div>
          <div className="walk-fade" aria-hidden="true"></div>
          <div className="viewer-loading" data-walk="loading" role="status">
            <div className="compass"><div className="ring"></div><div className="ring two"></div><div className="core"><Icon name="footprints" /></div></div>
            <p>Stepping inside…</p>
            <div className="loader-bar indeterminate"><span></span></div>
          </div>
          <button type="button" className="walk-back" onClick={backToYacht}><Icon name="arrow-left" /> Back to yacht</button>
          <div className="viewer-hint" data-walk="hint"><Icon name="move" /> Drag to look · Tap a marker to walk</div>
          <div className="viewer-controls" role="toolbar" aria-label="Walkthrough controls">
            <button type="button" data-walk="reset" aria-label="Return to the start" title="Return to the start"><Icon name="rotate-ccw" /></button>
            <button type="button" data-walk="full" aria-label="Full screen" title="Full screen"><Icon name="maximize" /></button>
          </div>
          <div className="viewer-fallback hidden" data-walk="fallback">
            <span className="empty-ic"><Icon name="alert-triangle" /></span>
            <h4>The walkthrough couldn’t load</h4>
            <p>Check your connection and refresh in a WebGL-enabled browser.</p>
          </div>
        </div>
      </div>
      <div className="walk-areas" role="group" aria-label="Choose an area">
        <div className="walk-group">
          <button type="button" aria-pressed={!area} onClick={backToYacht} disabled={!area}>Whole yacht</button>
        </div>
        {GROUPS.map(group => (
          <div key={group} className="walk-group">
            <span>{group}</span>
            {AREAS.filter(item => item.group === group).map(item => (
              <button key={item.id} type="button" aria-pressed={item.id === areaId} onClick={() => chooseArea(item.id)}>{item.name}</button>
            ))}
          </div>
        ))}
      </div>
      <div className="walk-info">
        <div aria-live="polite">
          <strong>{area ? area.name : 'The Andromeda'}</strong>
          <p>{area ? describe(area) : 'Pick a marker on the yacht, or an area above, to step inside.'}</p>
        </div>
        {area && <div className="walk-views" role="group" aria-label="Walk to">
          {area.views.map(view => (
            <button key={view.id} type="button" aria-pressed={view.id === viewId} onClick={() => rooms.current.goTo(view.id)}>{view.label}</button>
          ))}
        </div>}
      </div>
    </div>
  )
})
