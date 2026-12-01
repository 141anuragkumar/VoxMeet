# VoxMeet
VoxMeet - is my first major project a video calling and meeting app featuring a unique capability: regardless of the language being spoken, the other person will have the option to switch to their preferred language via live translation.


## HERE THE FIRST STEP of PHASE 1 (BACKEND)
     # AUTH MODULE - 1
     Feature i built
      -user entity
      -JWT
      -utility
      -Security config
      Signup/login/me endpoint
     
     ## ---Layered architecture
             - controller
             - service
             - model/entity
             - dto
             - config
             - exception
     # MEETING MODULE - 2
     # SIGNALLING MODULE - 3

## HERE THE SECOND PHASE IS WebRTC VIDEOCALL(FRONTEND + BACKEND)
     # New Meeting 
     # Create Request
     # Meeting Request 
     # Meeting Respinse
     # Guest join request 
     # Guest Join Response 
     # Meeting service
     # Meeting controller 
     # Participant token util

     ⭐ Test in Postman
         - Create a meeting
           POST http://localhost:8080/api/meetings
           Headers: `Authorization: Bearer YOUR_ACCESS_TOKEN`
           
         - Get meeting info
           GET http://localhost:8080/api/meetings/PASTE_MEETING_ID
           
         - Guest joins
           POST http://localhost:8080/api/meetings/PASTE_MEETING_ID/join
           
         - End meeting
           PUT http://localhost:8080/api/meetings/PASTE_MEETING_ID/end
           
         - Confirm guest join now fails
           POST http://localhost:8080/api/meetings/PASTE_MEETING_ID/join
         
           

## HERE THE THIRD PHASE IS TRANSLATION MODULE OF LIVE AUTO TRANSLAATION (FRONTEND + BACKEND)
     # Participant Connection
     # Room Registery
     # Signaling web Socket Handler
     # Signaling web Socket config

          Testing 

## Author
Built by Anurag kumar — LinkedIn https://www.linkedin.com/in/anuragkumar002" · GitHub https://github.com/141anuragkumar/VoxMeet
            
