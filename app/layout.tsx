import type { Metadata } from 'next'; import './globals.css'; import {Header,Footer} from '@/components/SiteShell';
export const metadata:Metadata={title:{default:'Veyora Travels | Your Journey, Our Priority',template:'%s | Veyora Travels'},description:'Thoughtful international travel planning, study abroad guidance and carefully sourced opportunities.'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body><Header/><main>{children}</main><Footer/></body></html>}
