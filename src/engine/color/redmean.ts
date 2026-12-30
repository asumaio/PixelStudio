// cheap perceptual distance between two RGB colours ("redmean")
export function redmeanDistance(a: ArrayLike<number>, b: ArrayLike<number>) {
  const redMean = (a[0] + b[0]) / 2
  const r = a[0] - b[0]
  const g = a[1] - b[1]
  const bl = a[2] - b[2]
  return (2 + redMean / 256) * r * r + 4 * g * g + (3 - redMean / 256) * bl * bl
}
