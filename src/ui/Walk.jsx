import { Panel, Prompt, TopBar } from './Hud.jsx'
import { CityMap, GameHud } from './GameHud.jsx'

// Everything only needed when walking the city freely, loaded when someone does.
export default function Walk() { return <><TopBar /><GameHud /><Prompt /><CityMap /><Panel /></> }
