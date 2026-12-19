import GlobalNetworkGlobe, { DEFAULT_GLOBE_HUBS } from './GlobalNetworkGlobe'

/**
 * Backwards-compatible wrapper around the upgraded Global Network Globe.
 * Pages that simply render <ThreeGlobeCanvas /> (e.g. TransferPage) get the new
 * Three.js globe with auto-cycling hub focus. HomePage drives it directly via
 * GlobalNetworkGlobe so the selected datacenter card and the globe stay in sync.
 */
export default function ThreeGlobeCanvas(props) {
  return <GlobalNetworkGlobe hubs={DEFAULT_GLOBE_HUBS} {...props} />
}
