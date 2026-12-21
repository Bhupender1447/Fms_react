import React from 'react';
import { Link } from 'react-router-dom';
import { usePlanningRequest } from './planningData';
import { RequestState, SidePanel } from './PlanningWorkspace';

function TripSummary({title,trip}){const appointment=trip?.pickup_at?new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short',timeZone:trip.timezone||'America/Toronto'}).format(new Date(trip.pickup_at)):trip?.pickup_date?new Date(trip.pickup_date+'T12:00:00').toLocaleDateString()+' · time unknown':'not recorded';return <section className="planning-driver-summary"><h3>{title}</h3>{trip?<><Link to={trip.links.view}>{trip.number} ↗</Link><p>{trip.origin} → {trip.destination}</p><small>{trip.status} · Pickup {appointment}<br/>Truck {trip.truck || 'not recorded'} · Trailer {trip.trailer || 'not recorded'}</small></>:<p>No matching trip recorded.</p>}</section>;}
export default function DriverScheduleDetail({driver,params,onClose}){
  const valid=/^[1-9]\d*$/.test(String(driver.id));
  const request=usePlanningRequest(`planner/drivers/${driver.id}`,params,valid);
  const data=request.data;
  return <SidePanel title={`${driver.fname} ${driver.lname}`} onClose={onClose}><RequestState request={request}/>{!valid&&<p>The assigned login is not uniquely linked to an authorized driver record. Open Driver Management to review the link.</p>}{data&&<>
    <p>{data.driver.phone || 'Phone not recorded'} · {data.driver.email || 'Email not recorded'}</p>
    <p className="planning-note">Saved IFM schedule as of {data.as_of_day}. Driver history is queried independently of the calendar page. HOS and legal driving eligibility are not assessed.</p>
    {!data.identity_verified&&<p className="planning-error">This driver has no unique active login link for this account. Trip history is withheld.</p>}
    <TripSummary title="Current trip" trip={data.current_trip}/><TripSummary title="Next scheduled pickup" trip={data.next_pickup}/>
    <TripSummary title="Last completed trip" trip={data.last_completed_trip}/>
    <h3>Upcoming trips</h3>{data.upcoming_trips.length?<ol>{data.upcoming_trips.map(trip=><li key={trip.id}><Link to={trip.links.view}>{trip.number}</Link> · {trip.pickup_date}</li>)}</ol>:<p>No upcoming assignments recorded.</p>}
    <div className="planning-actions"><Link to={`/drivers?account_id=${params.account_id}&driver_id=${driver.id}`}>View Driver</Link><Link to="/triplist">View Trips</Link><Link to="/drivers">Assign Trip</Link></div>
  </>}</SidePanel>;
}
