import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Router } from 'wouter';
import { useHashLocation } from 'wouter/use-hash-location';
import './app.css';
import { App } from './app';
import { createUpdateManager } from './lib/update-manager';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const updateManager = createUpdateManager();

const root = document.getElementById('root');
if (!root) throw new Error('The application root is missing');

console.info(`                                       
 
  @@@@@                            
 @@@@@@@                           
 @@@@@@@@@@@@@@@                   
    @@@@@@@@@@@@@@@@@@@@@@@@@@     
    @@@@@@@@@@@@@@@@@@@@@@@@@@     
    @@@@                  @@@@     
    @@@@                  @@@@     
    @@@@                  @@@@     
    @@@@                 @@@@      
    @@@@@@@@@@@@@@@@@@@@@@@@@      
    @@@@@@@@@@@@@@@@@@@@@@@@@      
    @@@@@@@@@@@@@@@@@@@@@@@@       
    @@@@                           
  @@@@@@@@@@@@@@@@@@@@@@@@@        
 @@@@@@@@@@@@@@@@@@@@@@@@@@@@      
 @@@@  @@@@       @@@@@  @@@@      
 @@@@@@@@@@        @@@@@@@@@@      
  @@@@@@@@         @@@@@@@@@       
    @@@               @@@          
                                       
           Shoplist

made with ♥  by https://www.soren.codes
`);

createRoot(root).render(
  <QueryClientProvider client={queryClient}>
    <Router hook={useHashLocation}>
      <App updateManager={updateManager} />
    </Router>
  </QueryClientProvider>,
);
