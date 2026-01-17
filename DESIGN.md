## General frontend implementation details.
### Routing
- use next app router (file-based routing system):
  - route groups (dashboard)
  - dynamic routes (for path that have id in url)
### Validation
- UI validation (HTML build-in validation)
- Client side validation (handleSubmit)
- API validation with middleware
### Data fetching
```
Client Component → lib/api.ts → Next.js API Routes → JSON Server
                                 (Protected Layer)
```
### State management
- use React built-in hooks
  - Component state
  - Filter state pattern (temp state)
  - Authentication state (cookie-based)
<br/><br/>

## Describe trade-off, shortcut you take to implement the assignment in time constraint. How would it be done properly if there's no time constraints?
trade-off: responsive, ux/ui friendly, maintainable
if there is no time constrints, this website can be more friendly ux/ui, more secure and more maintainable
<br/><br/>

## Frontend design/implementation questions (you can focus on frontend, and briefly explain in backend)
### How would you implement form validation in a maintainable way?
- Multiple-layer validation
- Inline validation messages
### How would you implement role-based features in a maintainable way? (imagine there are more features and more roles in the system)
- Use permission helper functions (common function)
- Component level permission
- Field level permission
- API level authorization
### How would you implement persisted query parameters for listing pages? (so that refreshing page will still keep the filter)
- Use Nextjs useSeachParams and useRouter
- Customer hook for cleaner code
- Handle initial load from URL
### Describe how a form that involves multiple steps can be implemented. What would it take to allow the user to navigate forward/backward between steps? and what
- State machine approach
- URL-based navigation
- State persistence strategies
- Validation strategy
<br/><br/>

## Backend questions
### What problem(s) do you see in the provided backend (JSON server)? and how would you like it to be fixed?
- json-server version 1.0.0-beta.3 can’t query by range of date, must change to use 0.17.4 instead but even so, it still doesn’t work with gt and lt, so I move to use only gte and lte. version 0.17.4 can’t use _embed too, they have _expand but it work with patient but not staff, so I manually fetch data of related user (both patients and staff)
- In appendix data model said appointments have field startTime and endTime but actual data only have field dateTime and all dateTime are in daytime of UTC timezone and all dateTime are in range of T08:15:00 to T16:45:00
    - First, I will change field name dateTime to startTime and add end time by plus 15 mins from startTime
    - Second, to ensure the data is reliable, I will adjust the time from UTC to +7, and ignore any time period between 9:00 - 16:00 range.
- since the db.json just json-based and each data are array object, 
    - there is no duplicate checking and if use update there will update only the first they found. There will be an unexpected response of API if there are 2 or more patient or staff with the same id
        - to prevent it, I need to check duplicate by ourself before create
    - _sort=id&_order=desc doesn’t work with number in form of string
        - I need to sort them by ourself by fetch all data and sort by id (id is manual increment, because if I don’t send id system will auto generate and I can’t sort anymore, use to sort by id because the old data not contain createdTime) then send to display at client
- if there is a lot of data, JSON server will be slow
    - if the requirement still need to use JSON server, I have to split JSON server by ourself. So _embed will not working but I still can query separately.
    - For improve appointment’s query, we can use appointment date to be a first key in JSON and appointment as a date. So I can request API to url/2026-01-15, API will return appointment of that date only to reduce read all appointment.

### How would you implement a backend API for preventing overlapping appointments on the same clinician?
- after I got request body. If status is COMPLETED or CANCLED, this one can update instantly. If not, I need to request to get all appointment that staffId=body.staffId and range of appointment date time with status PENDING or SCHEDULED (pending and scheduled aren't done yet). If you some appointment from API that mean this appointment from request body is overlapped.
### What would be the backend endpoints of you were to design it yourself, instead of using provided JSON server
- end points will be the same but there will have more authentication and validation, for ensure the data will meet requirement and be secure