# Plain LAN access

The learner explicitly requests plain HTTP from their personal home LAN. As the learner, I can enter the private LAN URL on my phone, sign in with the existing account, and submit drills. I can still use the exact loopback URL on the host. No router or public exposure changes. The user is informed that HTTP does not encrypt login and traffic.

Acceptance: bind only loopback and the selected private LAN IP; allow exact LAN origin without loosening mutation origin checks for other sites; preserve MongoDB and existing credentials; sustain full drill submission when secure-context UUID generation is absent. Test before recreating the live container and verify real LAN binding, service health, and origin behavior afterward.
