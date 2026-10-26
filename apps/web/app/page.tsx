'use client';

import { useEffect, useState } from 'react';


export default function Home() {

  const [state, setStatus] = useState();

  useEffect(() => {

    fetch(`${process.env.NEXT_PUBLIC_API_URL}/health`)
      .then((res) => res.json())
      .then((data) => {
        console.log(data);
        setStatus(data.status);
      })

  }, []);


  return (<>
    <main className='h-screen w-full flex items-center justify-center'>

      <p className="text-green-800 font-semibold">
        This is SupaBolt Web Application
        The API is running at status = {state}
      </p>

    </main>
  </>)

}


