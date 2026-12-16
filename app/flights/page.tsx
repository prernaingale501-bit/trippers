"use client";
import {useEffect,useState} from "react";
import FlightCheckout from "../bookings/FlightCheckout";
import ProviderFlights from "./ProviderFlights";
import "../bookings/bookings.css";
export default function Page(){const [duration,setDuration]=useState(0);const [q,Q]=useState<Record<string,string>|null>(null);useEffect(()=>Q(Object.fromEntries(new URLSearchParams(location.search))),[]);if(!q)return <main className="flight-page">Loading flights…</main>;if(q.live==="1")return <ProviderFlights/>;return <main className="flight-page full-booking"><header className="flight-hero"><a className="booking-home-logo" href="../">TripVerse.</a><p className="eyebrow">TRIPVERSE · FLIGHTS</p><h1>{q.from&&q.to?`${q.from} → ${q.to}`:"Every journey begins somewhere."}</h1><p>{duration?`Estimated journey: ${Math.floor(duration/60)}h ${duration%60}m`:"Journey duration available after search"} · Demo booking</p></header><FlightCheckout onDuration={setDuration} initial={{...q,date:q.date||q.departure||"",origin:q.origin||"",destination:q.destination||""}}/></main>}
