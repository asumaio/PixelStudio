/** Small DOM helpers. */

/** The element with this id. Most lookups are form fields, hence the default type. */
export const $ = <T extends HTMLElement = HTMLInputElement>(id: string) =>
  document.getElementById(id) as T

export const all = <T extends HTMLElement = HTMLElement>(selector: string) => [
  ...document.querySelectorAll<T>(selector),
]

/** Writes a slider's value next to its label. */
export const showSliderValue = (id: string) => {
  $(id).previousElementSibling!.textContent = $(id).value
}
