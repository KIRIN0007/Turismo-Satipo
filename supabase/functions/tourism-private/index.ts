import {accountAPI} from '../../../server/accounts.mjs';
import geography from '../../../public/data/satipo-geography.json' with {type:'json'};
import {createTourismPrivateHandler,edgeEnvironment} from './handler.mjs';

// Supabase injects these keys into the Edge runtime. They stay here; Render
// supplies only a user's access token and never receives a privileged key.
const env={...edgeEnvironment(name=>Deno.env.get(name)),SATIPO_GEOGRAPHY:geography};
Deno.serve(createTourismPrivateHandler(accountAPI,env));
