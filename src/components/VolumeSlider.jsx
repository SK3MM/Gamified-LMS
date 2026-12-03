import "../styles/Volume.css";

// One volume row: [label] [slider] [value]. Violet thumb, green when touched.
export default function VolumeSlider({ label = "", value, onChange }) {
  return (
    <label className={`volume-slider ${label ? "" : "is-unlabeled"}`}>
      {label && <span>{label}</span>}
      <input
        type="range"
        min="0"
        max="100"
        step="1"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={`${label || "Master"} volume`}
      />
      <output>{value}</output>
    </label>
  );
}
