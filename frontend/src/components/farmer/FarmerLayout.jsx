import { Sprout } from 'lucide-react'

export default function FarmerLayout({ children, right = null }) {
  return (
    <div className='min-h-screen bg-gradient-to-br from-emerald-900 via-teal-900 to-slate-900 text-white flex justify-center'>
      <div className='w-full max-w-md px-4 py-6 flex flex-col gap-4'>
        <header className='flex items-center justify-between'>
          <div className='flex items-center gap-2'>
            <Sprout className='w-7 h-7 text-emerald-300' />
            <span className='text-xl font-bold'>HerdSense AI</span>
          </div>
          {right}
        </header>
        {children}
      </div>
    </div>
  )
}
