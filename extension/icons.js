const shapes = {
  paper: "M6 3h9l4 4v14H5V3h1 M14 3v6h5M9 13h6M9 17h5",
  cite: "M10 6H7a4 4 0 0 0-4 4v7h7v-6H6q0-2 4-2zM21 6h-3a4 4 0 0 0-4 4v7h7v-6h-4q0-2 4-2z",
  data: "M3 6a9 3 0 1 0 18 0a9 3 0 1 0-18 0v12a9 3 0 0 0 18 0V6M3 12a9 3 0 0 0 18 0",
  code: "M7 7l-5 5 5 5m10-10 5 5-5 5M14 4l-4 16",
  graph:
    "M12 8a3 3 0 1 0 0-6 3 3 0 1 0 0 6M5 21a3 3 0 1 0 0-6 3 3 0 1 0 0 6M19 21a3 3 0 1 0 0-6 3 3 0 1 0 0 6M10 8l-4 7M14 8l4 7M8 18h8",
  upload: "M12 16V3m-5 5 5-5 5 5M3 15v5h18v-5",
  web: "M3 4h18v16H3zM3 9h18M6 6.5h.1M9 6.5h.1",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6",
  wide: "M9 3H3v6M15 3h6v6M3 15v6h6M21 15v6h-6",
  copy: "M9 9h11v12H9zM5 15H3V3h12v2",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3",
  plus: "M5 12h14M12 5v14",
  close: "M5 5l14 14M5 19 19 5",
  arrow: "M4 12h16M14 6l6 6-6 6",
};
export function icon(name) {
  return (
    '<svg class="symbol" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    shapes[name] +
    '"/></svg>'
  );
}
