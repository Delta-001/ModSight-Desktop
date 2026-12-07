import { MouseEvent, useRef } from "react";

import { api } from "../api";

/** Pastille : clic pour ouvrir, glisser pour déplacer, clic droit pour le menu */
export function Bubble({ connected }: { connected: boolean; }) {
    const drag = useRef<{ x: number; y: number; moved: boolean; } | null>(null);

    function onMouseDown(e: MouseEvent) {
        if (e.button !== 0) return;
        drag.current = { x: e.screenX, y: e.screenY, moved: false };
        const onMove = (ev: globalThis.MouseEvent) => {
            const d = drag.current;
            if (!d) return;
            const dx = ev.screenX - d.x;
            const dy = ev.screenY - d.y;
            if (!d.moved && Math.hypot(dx, dy) < 4) return;
            d.moved = true;
            d.x = ev.screenX;
            d.y = ev.screenY;
            api.moveBy(dx, dy);
        };
        const onUp = () => {
            window.removeEventListener("mousemove", onMove);
            window.removeEventListener("mouseup", onUp);
            if (drag.current?.moved) api.moveEnd();
            else api.setMode("panel");
            drag.current = null;
        };
        window.addEventListener("mousemove", onMove);
        window.addEventListener("mouseup", onUp);
    }

    return (
        <div
            className={`bubble ${connected ? "bubble-on" : "bubble-off"}`}
            title={connected ? "ModSight : glisse un message ou un avatar ici" : "ModSight : pont Discord non connecté"}
            onMouseDown={onMouseDown}
            onContextMenu={e => { e.preventDefault(); api.bubbleMenu(); }}
        >
            👁
        </div>
    );
}
