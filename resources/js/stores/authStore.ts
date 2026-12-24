import {create} from 'zustand'
import {login} from '@/lib/services/authService'

export const useAuthStore=create<{isLoading:boolean;login:typeof login}>((set)=>({
  isLoading:false,
  async login(email,password){
    set({isLoading:true})
    try{await login(email,password)}finally{set({isLoading:false})}
  }
}))
