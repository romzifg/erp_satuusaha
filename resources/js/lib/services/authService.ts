import {router} from '@inertiajs/react'

export function login(email:string,password:string) {
  return new Promise<void>((resolve,reject)=>{
    router.post('/login',{email,password},{
      onSuccess:()=>resolve(),
      onError:errors=>reject(new Error(errors.email || errors.password || 'Login gagal')),
      onCancel:()=>reject(new Error('Login dibatalkan')),
      onFinish:()=>reject(new Error('Koneksi gagal. Coba lagi.'))
    })
  })
}
