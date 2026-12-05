import { Children, useEffect, useRef } from "react";
import "../styles/Carousel.css";

// Moving the mouse further than this (px) counts as a drag, not a click.
const DRAG_PX = 6;

// A normal horizontal slider (Library, Study chapters, Adventure, lesson
// pick). Cards keep their size and opacity — only hover / press changes
// them. Slide it with a finger, the mouse (drag), the wheel or the arrow
// keys. The card size, gap and offsets come from CSS variables on
// `className`: --carousel-gap, --carousel-left, --carousel-top.
export default function Carousel({ children, className = "", label }) {
  const items = Children.toArray(children);

  const slider = useRef(null);
  const drag = useRef(null);
  const suppressClick = useRef(false);

  function handlePointerDown(event) {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    drag.current = { x: event.clientX, left: slider.current.scrollLeft, moved: false };
  }

  function handlePointerMove(event) {
    const state = drag.current;
    if (!state) return;

    const distance = event.clientX - state.x;

    if (!state.moved && Math.abs(distance) > DRAG_PX) {
      state.moved = true;
      slider.current.classList.add("is-dragging");
      slider.current.setPointerCapture?.(event.pointerId);
    }

    if (state.moved) slider.current.scrollLeft = state.left - distance;
  }

  function endDrag() {
    const state = drag.current;
    drag.current = null;
    if (!state) return;

    slider.current.classList.remove("is-dragging");

    // A drag must not also "click" the card it ended on.
    if (state.moved) {
      suppressClick.current = true;
      setTimeout(() => {
        suppressClick.current = false;
      }, 0);
    }
  }

  function handleClickCapture(event) {
    if (suppressClick.current) {
      event.stopPropagation();
      event.preventDefault();
    }
  }

  // The mouse wheel moves the cards sideways: one card per wheel notch.
  // (A native listener, so the page itself does not scroll at the same time;
  // a sideways trackpad swipe is left to the browser.)
  useEffect(() => {
    const el = slider.current;
    if (!el) return undefined;

    let lastNotch = 0;
    let target = 0;

    function handleWheel(event) {
      if (Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
      if (el.scrollWidth <= el.clientWidth) return;
      event.preventDefault();

      const now = performance.now();
      if (now - lastNotch < 110) return; // one step per notch, not per pixel

      const slides = el.querySelectorAll(".carousel-slide");
      if (slides.length === 0) return;
      const step = slides.length > 1 ? slides[1].offsetLeft - slides[0].offsetLeft : slides[0].offsetWidth;
      if (!(step > 0)) return;

      // while a step is still sliding, build on its target
      const current = now - lastNotch > 400 ? Math.round(el.scrollLeft / step) : target;
      const last = Math.max(0, Math.round((el.scrollWidth - el.clientWidth) / step));
      target = Math.min(last, Math.max(0, current + Math.sign(event.deltaY)));
      lastNotch = now;

      el.scrollTo({ left: target * step, behavior: "smooth" });
    }

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, []);

  function handleKeyDown(event) {
    const step = slider.current.clientWidth * 0.6;
    if (event.key === "ArrowRight") slider.current.scrollBy({ left: step, behavior: "smooth" });
    if (event.key === "ArrowLeft") slider.current.scrollBy({ left: -step, behavior: "smooth" });
  }

  return (
    <div
      ref={slider}
      className={`carousel ${className}`}
      role="group"
      aria-roledescription="carousel"
      aria-label={label}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onClickCapture={handleClickCapture}
      onKeyDown={handleKeyDown}
    >
      <div className="carousel-track">
        {items.map((item, i) => (
          <div key={item.key ?? i} className="carousel-slide">
            {item}
          </div>
        ))}
      </div>
    </div>
  );
}
