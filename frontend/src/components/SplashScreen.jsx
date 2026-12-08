import { useEffect, useState } from "react";

// shown once not each time 
let alreadyShown = false;

export default function SplashScreen(){
    const [visible, setVisible] = useState(!alreadyShown);
     useEffect(() => {
        if (!visible) return;
        const timer = setTimeout(() => {
            alreadyShown = true;
            setVisible(false);

        }, 2200);
        return () => clearTimeout(timer)
     }, [visible]);

     if (!visible) return null;

     return(
        <div className="vm-splash">
            <style>{css}</style>
            <img src="/log.gif" alt="VoxMeet" className="vm-splash-logo" />
            {/* <div className="vm-splash-wave" aria-hidden="true">
                {[0, 1, 2, 3, 4].map((i) => (
                    <span key={i} style={{animationDelay:'${i * 0.12}s'}}/>
                 ))}
            </div> */}
        </div>
     );
}


const css = `
.vm-splash {
  position: fixed; inset: 0; z-index: 9999;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 28px;
  background: #FAF6EF;
  animation: vm-out 0.4s ease 1.8s forwards;
}
.vm-splash-logo { width: min(260px, 60vw); height: auto; animation: vm-in 0.8s ease both; }
.vm-splash-wave { display: flex; align-items: center; gap: 6px; height: 28px; }
.vm-splash-wave span {
  width: 5px; height: 28px; border-radius: 3px; background: #1B6B63;
  animation: vm-wave 0.9s ease-in-out infinite;
}
@keyframes vm-in { from { opacity: 0; transform: scale(0.85); } to { opacity: 1; transform: scale(1); } }
@keyframes vm-wave { 0%, 100% { transform: scaleY(0.3); } 50% { transform: scaleY(1); } }
@keyframes vm-out { to { opacity: 0; } }
@media (prefers-reduced-motion: reduce) {
  .vm-splash-logo, .vm-splash-wave span { animation: none; }
}
`;