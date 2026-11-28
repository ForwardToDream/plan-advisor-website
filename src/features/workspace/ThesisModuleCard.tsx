import React, { useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Paper,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import { useAdvisor } from '../../store/AdvisorContext';
import { CARD_CONTENT_SX } from '../../theme/layout';

export const ThesisModuleCard: React.FC = React.memo(() => {
  const { state, dispatch } = useAdvisor();
  const [infoOpen, setInfoOpen] = useState(false);

  return (
    <Card sx={{ minWidth: 0, width: '100%' }}>
      <CardContent sx={CARD_CONTENT_SX}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'stretch', sm: 'center' }}
          spacing={1.2}
          sx={{ minWidth: 0 }}
        >
          <Stack direction="row" alignItems="center" spacing={0.75} flexWrap="wrap" useFlexGap>
            <Typography variant="subtitle1" sx={{ fontSize: { xs: 15, sm: 16 } }}>
              毕业设计
            </Typography>
            <Chip
              size="small"
              color="primary"
              variant="outlined"
              label={`${state.plan.thesisCredits} cr`}
              sx={{ fontFamily: 'monospace', fontWeight: 800, height: 24 }}
            />
            <Tooltip title="学分说明">
              <IconButton
                size="small"
                aria-label="毕业设计学分说明"
                onClick={() => setInfoOpen(true)}
                sx={{ p: 0.35, color: 'text.secondary' }}
              >
                <ErrorOutlineRoundedIcon sx={{ fontSize: 17 }} />
              </IconButton>
            </Tooltip>
          </Stack>

          <ToggleButtonGroup
            size="small"
            exclusive
            color="primary"
            value={state.plan.thesisCredits}
            onChange={(_, v: 10 | 13 | null) => v && dispatch({ type: 'SET_THESIS_CREDITS', credits: v })}
            sx={{ width: { xs: '100%', sm: 'auto' }, maxWidth: '100%' }}
          >
            <ToggleButton
              value={10}
              sx={{
                flex: { xs: 1, sm: 'none' },
                px: { xs: 1, sm: 1.8 },
                minHeight: 38,
                fontSize: { xs: 12, sm: 12.5 },
              }}
            >
              10 cr
            </ToggleButton>
            <ToggleButton
              value={13}
              sx={{
                flex: { xs: 1, sm: 'none' },
                px: { xs: 1, sm: 1.8 },
                minHeight: 38,
                fontSize: { xs: 12, sm: 12.5 },
              }}
            >
              13 cr
            </ToggleButton>
          </ToggleButtonGroup>
        </Stack>

        <Dialog open={infoOpen} onClose={() => setInfoOpen(false)} fullWidth maxWidth="xs">
          <DialogTitle
            component="div"
            sx={{ py: 1.35, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}
          >
            <Typography variant="subtitle1" fontWeight={700}>
              毕业设计学分说明
            </Typography>
            <Tooltip title="关闭">
              <IconButton size="small" aria-label="关闭" onClick={() => setInfoOpen(false)}>
                <CloseRoundedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </DialogTitle>
          <DialogContent dividers>
            <Stack spacing={1.2}>
              <Paper variant="outlined" sx={{ p: 1.25, borderRadius: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.4 }}>
                  <Chip size="small" color="primary" label="10 cr" sx={{ fontFamily: 'monospace', fontWeight: 800, height: 20 }} />
                  <Typography variant="body2" fontWeight={700}>
                    分流专业标准
                  </Typography>
                </Box>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', lineHeight: 1.55 }}>
                  智能制造工程培养方案（常规班与未来技术班）规定的毕业设计学分；按《附件 1》原则上随所选分流专业执行。
                </Typography>
              </Paper>

              <Paper variant="outlined" sx={{ p: 1.25, borderRadius: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.4 }}>
                  <Chip size="small" variant="outlined" label="13 cr" sx={{ fontFamily: 'monospace', fontWeight: 800, height: 20 }} />
                  <Typography variant="body2" fontWeight={700}>
                    大师班原模板
                  </Typography>
                </Box>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', lineHeight: 1.55 }}>
                  人工智能（新工科大师班）原始培养方案模板中的毕业设计学分；若最终审核按原大师班模板口径执行，可切换此档试算。
                </Typography>
              </Paper>

              <Typography variant="caption" color="text.secondary">
                最终学分认定以学院审核口径为准。
              </Typography>
            </Stack>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
});
