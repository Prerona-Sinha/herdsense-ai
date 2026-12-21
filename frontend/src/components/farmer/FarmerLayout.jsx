import { Sprout } from 'lucide-react'

// Put your photo at frontend/public/farm-bg.jpg. If it is missing, the green gradient shows instead.
const BACKGROUND = {
  backgroundImage:
    'linear-gradient(rgba(4, 30, 24, 0.68), rgba(3, 18, 22, 0.82)), url(/farm-bg.jpg), linear-gradient(135deg, #064e3b, #134e4a, #0f172a)',
  backgroundSize: 'cover',
  backgroundPosition: 'center',
  backgroundAttachment: 'fixed',
}

export default function FarmerLayout({ children, right = null }) {
  return (
    <div className='min-h-screen text-white flex justify-center' style={BACKGROUND}>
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
