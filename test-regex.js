const url = "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
function getEmbedUrl(url) {
  if (url.includes("youtube.com/watch?v=")) {
    return url.replace("watch?v=", "embed/")
  }
  if (url.includes("youtu.be/")) {
    return url.replace("youtu.be/", "youtube.com/embed/")
  }
  return url
}
console.log(getEmbedUrl(url))
