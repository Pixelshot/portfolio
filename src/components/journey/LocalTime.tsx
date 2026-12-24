"use client"

import { useSyncExternalStore } from "react"

const read = () => new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kuala_Lumpur", timeZoneName: "short" })
const everyFewSeconds = (notify: () => void) => {
    const timer = setInterval(notify, 5000)
    return () => clearInterval(timer)
}

/** The time in Kuala Lumpur, filled in on the visitor's side. */
export function LocalTime() {
    const time = useSyncExternalStore(everyFewSeconds, read, () => "")
    return <p>Kuala Lumpur, Malaysia{time && `, ${time}`}</p>
}
