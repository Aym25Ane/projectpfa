export function toTitle(value: string) {
  return value
    .split(/[-_:]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ")
}

export function formatPermissionLabel(name: string) {
  const [, actionPart = name] = name.split(":")
  return toTitle(actionPart.replace(/:/g, " "))
}

export function formatModuleLabel(module: string) {
  return toTitle(module.replace(/_/g, " "))
}
