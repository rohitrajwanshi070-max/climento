"use client";
import { Printer } from "lucide-react";
export function PrintReceiptButton(){return <button type="button" onClick={()=>window.print()} className="inline-flex h-10 items-center gap-2 rounded-full bg-midnight px-5 text-sm font-bold text-white"><Printer className="h-4 w-4"/>Print / Save as PDF</button>;}
