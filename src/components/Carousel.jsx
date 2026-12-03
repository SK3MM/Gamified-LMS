import { Children, useRef } from "react";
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

  // The mouse wheel slides the cards sideways too.
  function handleWheel(event) {
    if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
      slider.current.scrollLeft += event.deltaY;
    }
  }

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
      onWheel={handleWheel}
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
