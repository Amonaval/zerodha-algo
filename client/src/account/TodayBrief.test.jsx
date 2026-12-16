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
