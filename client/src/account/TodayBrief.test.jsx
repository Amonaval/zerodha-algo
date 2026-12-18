import { MemoryRouter } from 'react-router';
import { render,screen,within,fireEvent } from '@testing-library/react';
import { describe,it,expect,vi } from 'vitest';
import TodayBrief from './TodayBrief.jsx';
const holding=(symbol,quantity='1',avgPrice='10')=>({symbol,quantity,avgPrice,source:'manual'});
describe('Today briefing',()=>{
  it('shows truthful coverage, filters and explicit tracking action',()=>{
    const onTrack=vi.fn();
    render(<TodayBrief holdings={[holding('INFY','2'),holding('TCS')]} watchlist={[{symbol:'INFY'},{symbol:'ABB'}]} receivedAt={0} disabled={false} onTrack={onTrack}/>);
    const section=screen.getByRole('region',{name:'Today'});
    const view=within(section);
    expect(view.getByText('0 / 3',{exact:true})).toBeTruthy();
    expect(view.getByText(/Not a market-data timestamp/)).toBeTruthy();
    expect(view.queryByRole('list',{name:'Personal stock review list'})).toBeNull();
    fireEvent.click(view.getByRole('button',{name:'Show stock review list'}));
    expect(view.getAllByRole('listitem')).toHaveLength(3);
    fireEvent.click(view.getByRole('button',{name:'Not followed'}));
    expect(view.getAllByRole('listitem')).toHaveLength(1);
    fireEvent.click(view.getByRole('button',{name:'Track TCS from Today'}));
    expect(onTrack).toHaveBeenCalledWith('TCS');
    fireEvent.click(view.getByRole('button',{name:'Watchlist only'}));
    expect(view.getAllByRole('listitem')).toHaveLength(1);
    expect(view.getByText('ABB',{exact:true})).toBeTruthy();
  });
  it('review is explicit and feedback is local',()=>{
    render(<TodayBrief holdings={[holding('INFY')]} watchlist={[]} onTrack={()=>{}}/>);
    fireEvent.click(screen.getByRole('button',{name:'Mark briefing reviewed'}));
    expect(screen.getByText(/Briefing reviewed. 0\/1 stock close comparisons/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Useful',exact:true}));
    expect(screen.getByRole('status').textContent).toContain('not sent or stored');
  });
  it('shows onboarding and blocks malformed records',()=>{
    const {rerender}=render(<TodayBrief holdings={[]} watchlist={[]} onTrack={()=>{}}/>);
    expect(screen.getByRole('link',{name:'Go to holdings'}).getAttribute('href')).toBe('#account-holdings');
    rerender(<TodayBrief holdings={[holding('INFY','0')]} watchlist={[]} onTrack={()=>{}}/>);
    expect(screen.getByText(/Saved records need review/)).toBeTruthy();
    expect(screen.queryByRole('list',{name:'Personal stock review list'})).toBeNull();
  });
});

it('preserves the chosen layout and only attributes a complete comparable move',()=>{
  const props={embedded:true,holdings:[holding('INFY','3'),holding('TCS','18'),holding('WIPRO','82')],watchlist:[],
    market:{stale:false,indices:[],stocks:[['INFY','1200','1250'],['TCS','1050','1000'],['WIPRO','101','100']]
      .map(([symbol,close,previousClose])=>({symbol,close,previousClose,comparable:true}))}};
  const view=values=><MemoryRouter><TodayBrief {...values}/></MemoryRouter>;
  const {rerender,unmount}=render(view(props));
  const layout=()=>screen.getByRole('combobox',{name:'Desktop layout'});
  fireEvent.change(layout(),{target:{value:'Focus'}});
  expect(screen.getByText(/Your other holdings lost ₹68.00 combined/)).toBeTruthy();
  rerender(view({...props,complete:false}));
  expect(screen.queryByText(/Your other holdings/)).toBeNull();
  fireEvent.change(layout(),{target:{value:'Classic'}});
  expect(screen.getByText('Day movement · covered holdings')).toBeTruthy();
  unmount();
  render(view(props));
  expect(layout().value).toBe('Classic');
  fireEvent.change(layout(),{target:{value:'Detailed'}});
  fireEvent.click(screen.getByRole('button',{name:'Expand all'}));
  expect(screen.getByRole('list',{name:'Personal stock review list'})).toBeTruthy();
  localStorage.removeItem('equitysaar.today.layout.desktop');
});

it('respects an existing browser preference until the user changes it',()=>{
  const key='equitysaar.today.layout';
  localStorage.setItem(key,'Focus');
  try{
    render(<MemoryRouter><TodayBrief embedded holdings={[]} watchlist={[]}/></MemoryRouter>);
    const layout=screen.getByRole('combobox',{name:'Desktop layout'});
    expect(layout.value).toBe('Focus');
    fireEvent.change(layout,{target:{value:'Detailed'}});
    expect(localStorage.getItem(key+'.desktop')).toBe('Detailed');
    expect(localStorage.getItem(key+'.mobile')).toBeNull();
    expect(localStorage.getItem(key)).toBe('Focus');
  }finally{
    localStorage.removeItem(key);
    localStorage.removeItem(key+'.desktop');
  }
});
